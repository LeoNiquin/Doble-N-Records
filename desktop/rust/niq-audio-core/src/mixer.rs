// NIQ mixer channel and ordered insert-chain adapter.
// Reuses Lemon Studio's GPL-3.0-or-later mixer fader and slot-blend primitives.

use crate::lemon_dsp::glide::Glide;
use crate::lemon_dsp::mixer::{fader_matrix, slot_blend, TrackEq};

pub const MAX_INSERTS: usize = 10;

#[derive(Debug, Clone, PartialEq)]
pub struct InsertSlot {
    pub id: String,
    pub enabled: bool,
    /// Wet proportion: 0.0 = fully dry, 1.0 = fully wet.
    pub mix: f32,
}

#[derive(Debug, Clone)]
pub struct MixerChannel {
    pub volume: i32,
    pub pan: i32,
    pub stereo_separation: i32,
    pub enabled: bool,
    /// Three-band channel EQ, processed before the ordered insert slots.
    pub eq: TrackEq,
    pub inserts: Vec<InsertSlot>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MixerError {
    InvalidStereoBuffer,
    InsertLimitReached,
    DuplicateInsertId,
    InsertNotFound,
    InvalidMix,
}

impl Default for MixerChannel {
    fn default() -> Self {
        Self {
            volume: 12800,
            pan: 0,
            stereo_separation: 0,
            enabled: true,
            eq: TrackEq::default(),
            inserts: Vec::new(),
        }
    }
}

impl MixerChannel {
    pub fn insert(&mut self, id: impl Into<String>, mix: f32) -> Result<usize, MixerError> {
        let id = id.into();
        if !mix.is_finite() || !(0.0..=1.0).contains(&mix) {
            return Err(MixerError::InvalidMix);
        }
        if self.inserts.len() >= MAX_INSERTS {
            return Err(MixerError::InsertLimitReached);
        }
        if self.inserts.iter().any(|slot| slot.id == id) {
            return Err(MixerError::DuplicateInsertId);
        }
        let index = self.inserts.len();
        self.inserts.push(InsertSlot { id, enabled: true, mix });
        Ok(index)
    }

    pub fn remove(&mut self, index: usize) -> Result<InsertSlot, MixerError> {
        if index >= self.inserts.len() {
            return Err(MixerError::InsertNotFound);
        }
        Ok(self.inserts.remove(index))
    }

    pub fn move_insert(&mut self, from: usize, to: usize) -> Result<(), MixerError> {
        if from >= self.inserts.len() || to >= self.inserts.len() {
            return Err(MixerError::InsertNotFound);
        }
        let slot = self.inserts.remove(from);
        self.inserts.insert(to, slot);
        Ok(())
    }

    pub fn set_insert_enabled(&mut self, index: usize, enabled: bool) -> Result<(), MixerError> {
        let slot = self.inserts.get_mut(index).ok_or(MixerError::InsertNotFound)?;
        slot.enabled = enabled;
        Ok(())
    }

    /// Runs each active insert in order, using Lemon Studio's dry/wet slot blend,
    /// then applies Lemon Studio's stereo fader matrix to the channel output.
    /// The callback must process the supplied wet buffer in place for the given insert ID.
    pub fn process<F>(&mut self, samples: &mut [f32], mut process_insert: F) -> Result<(), MixerError>
    where
        F: FnMut(&str, &mut [f32]),
    {
        if samples.len() % 2 != 0 {
            return Err(MixerError::InvalidStereoBuffer);
        }

        self.eq.process(samples);

        for slot in &self.inserts {
            if !slot.enabled || slot.mix <= 0.0 {
                continue;
            }
            let dry = samples.to_vec();
            let mut wet = dry.clone();
            process_insert(&slot.id, &mut wet);
            let dry_level = 1.0 - slot.mix;
            let mut glide = Glide::new(dry_level);
            let ramp = glide.block(dry_level, wet.len() / 2, f32::MAX);
            slot_blend(&mut wet, &dry, ramp);
            samples.copy_from_slice(&wet);
        }

        let [ll, rl, rr, lr] = fader_matrix(
            self.volume,
            self.pan,
            self.stereo_separation,
            self.enabled,
        );
        for frame in samples.chunks_exact_mut(2) {
            let left = frame[0];
            let right = frame[1];
            frame[0] = ll * left + rl * right;
            frame[1] = rr * right + lr * left;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn supports_exactly_ten_ordered_inserts() {
        let mut channel = MixerChannel::default();
        for i in 0..MAX_INSERTS {
            channel.insert(format!("fx-{i}"), 1.0).unwrap();
        }
        assert_eq!(channel.inserts.len(), 10);
        assert_eq!(channel.insert("eleventh", 1.0), Err(MixerError::InsertLimitReached));
    }

    #[test]
    fn reordering_changes_real_processing_order() {
        let mut channel = MixerChannel::default();
        channel.insert("add-one", 1.0).unwrap();
        channel.insert("double", 1.0).unwrap();
        channel.move_insert(1, 0).unwrap();
        let mut audio = [1.0, 1.0];
        let mut order = Vec::new();
        channel.process(&mut audio, |id, samples| {
            order.push(id.to_string());
            if id == "add-one" {
                samples.iter_mut().for_each(|x| *x += 1.0);
            } else {
                samples.iter_mut().for_each(|x| *x *= 2.0);
            }
        }).unwrap();
        assert_eq!(order, ["double", "add-one"]);
        assert_eq!(audio, [3.0, 3.0]);
    }

    #[test]
    fn bypassed_insert_does_not_process_audio() {
        let mut channel = MixerChannel::default();
        channel.insert("fx", 1.0).unwrap();
        channel.set_insert_enabled(0, false).unwrap();
        let mut audio = [0.25, -0.25];
        channel.process(&mut audio, |_, samples| samples.fill(0.0)).unwrap();
        assert_eq!(audio, [0.25, -0.25]);
    }

    #[test]
    fn wet_dry_mix_is_applied() {
        let mut channel = MixerChannel::default();
        channel.insert("mute", 0.25).unwrap();
        let mut audio = [1.0, -1.0];
        channel.process(&mut audio, |_, samples| samples.fill(0.0)).unwrap();
        assert!((audio[0] - 0.75).abs() < 1e-6);
        assert!((audio[1] + 0.75).abs() < 1e-6);
    }

    #[test]
    fn channel_eq_processes_audio_before_the_insert_chain() {
        let mut channel = MixerChannel::default();
        channel.eq.set(0, 0, 600); // +6 dB low shelf
        let mut audio = vec![0.1_f32; 2 * 44100];
        channel.process(&mut audio, |_, _| {}).unwrap();
        assert!(audio[audio.len() - 2] > 0.15);
        assert!(audio[audio.len() - 1] > 0.15);
    }

    #[test]
    fn rejects_non_stereo_audio() {
        let channel = MixerChannel::default();
        assert_eq!(channel.process(&mut [0.1], |_, _| {}), Err(MixerError::InvalidStereoBuffer));
    }
}
