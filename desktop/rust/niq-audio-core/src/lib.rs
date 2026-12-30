//! Small, deterministic DSP primitives shared by NIQ's native audio engine.
//! Audio is interleaved by frame: L, R, L, R for stereo.

use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AudioError {
    ZeroChannels,
    MisalignedBuffer,
    InvalidGain,
    InvalidCeiling,
}

impl fmt::Display for AudioError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::ZeroChannels => "channel count must be greater than zero",
            Self::MisalignedBuffer => "sample count must be divisible by channel count",
            Self::InvalidGain => "gain must be finite",
            Self::InvalidCeiling => "ceiling must be finite and in the range (0, 1]",
        };
        f.write_str(message)
    }
}

impl std::error::Error for AudioError {}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct AudioStats {
    pub frames: usize,
    pub channels: usize,
    pub peak: f32,
    pub rms: f32,
    pub clipped_samples: usize,
}

impl AudioStats {
    pub fn peak_dbfs(self) -> f32 {
        amplitude_to_db(self.peak)
    }

    pub fn rms_dbfs(self) -> f32 {
        amplitude_to_db(self.rms)
    }
}

fn amplitude_to_db(amplitude: f32) -> f32 {
    if amplitude <= 0.0 { -120.0 } else { (20.0 * amplitude.log10()).max(-120.0) }
}

/// Analyze interleaved floating-point PCM without modifying it.
pub fn analyze_interleaved(samples: &[f32], channels: usize) -> Result<AudioStats, AudioError> {
    validate_layout(samples.len(), channels)?;
    let mut peak = 0.0_f32;
    let mut sum_squares = 0.0_f64;
    let mut clipped_samples = 0;

    for &sample in samples {
        let finite = if sample.is_finite() { sample } else { 0.0 };
        let magnitude = finite.abs();
        peak = peak.max(magnitude);
        sum_squares += f64::from(finite) * f64::from(finite);
        if magnitude >= 1.0 { clipped_samples += 1; }
    }

    let rms = if samples.is_empty() {
        0.0
    } else {
        (sum_squares / samples.len() as f64).sqrt() as f32
    };

    Ok(AudioStats {
        frames: samples.len() / channels,
        channels,
        peak,
        rms,
        clipped_samples,
    })
}

/// Apply gain in dB and a transparent sample-peak safety ceiling in-place.
/// Non-finite input samples are silenced so they cannot poison the output chain.
pub fn apply_gain_with_ceiling(
    samples: &mut [f32],
    channels: usize,
    gain_db: f32,
    ceiling: f32,
) -> Result<AudioStats, AudioError> {
    validate_layout(samples.len(), channels)?;
    if !gain_db.is_finite() { return Err(AudioError::InvalidGain); }
    if !ceiling.is_finite() || ceiling <= 0.0 || ceiling > 1.0 {
        return Err(AudioError::InvalidCeiling);
    }

    let gain = 10.0_f32.powf(gain_db / 20.0);
    for sample in samples.iter_mut() {
        let input = if sample.is_finite() { *sample } else { 0.0 };
        *sample = (input * gain).clamp(-ceiling, ceiling);
    }

    analyze_interleaved(samples, channels)
}

fn validate_layout(sample_count: usize, channels: usize) -> Result<(), AudioError> {
    if channels == 0 { return Err(AudioError::ZeroChannels); }
    if sample_count % channels != 0 { return Err(AudioError::MisalignedBuffer); }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn analyzes_stereo_frames_and_peak() {
        let stats = analyze_interleaved(&[0.5, -0.5, 1.0, 0.0], 2).unwrap();
        assert_eq!(stats.frames, 2);
        assert_eq!(stats.channels, 2);
        assert_eq!(stats.peak, 1.0);
        assert_eq!(stats.clipped_samples, 1);
        assert!((stats.rms - (0.375_f32).sqrt()).abs() < 1e-6);
    }

    #[test]
    fn gain_is_applied_and_peak_is_kept_below_ceiling() {
        let mut audio = [0.25, -0.25, 0.75, -0.75];
        let stats = apply_gain_with_ceiling(&mut audio, 2, 6.0, 0.8).unwrap();
        assert!(audio[0] > 0.49 && audio[0] < 0.51);
        assert_eq!(audio[2], 0.8);
        assert_eq!(audio[3], -0.8);
        assert_eq!(stats.peak, 0.8);
        assert_eq!(stats.clipped_samples, 0);
    }

    #[test]
    fn non_finite_samples_are_silenced() {
        let mut audio = [f32::NAN, f32::INFINITY, -0.5, 0.5];
        let stats = apply_gain_with_ceiling(&mut audio, 2, 0.0, 1.0).unwrap();
        assert_eq!(audio, [0.0, 0.0, -0.5, 0.5]);
        assert_eq!(stats.frames, 2);
    }

    #[test]
    fn rejects_invalid_layout_and_parameters() {
        assert_eq!(analyze_interleaved(&[0.1], 0), Err(AudioError::ZeroChannels));
        assert_eq!(analyze_interleaved(&[0.1], 2), Err(AudioError::MisalignedBuffer));
        assert_eq!(
            apply_gain_with_ceiling(&mut [0.1], 1, f32::NAN, 1.0),
            Err(AudioError::InvalidGain)
        );
        assert_eq!(
            apply_gain_with_ceiling(&mut [0.1], 1, 0.0, 0.0),
            Err(AudioError::InvalidCeiling)
        );
    }

    #[test]
    fn empty_audio_has_zero_stats() {
        let stats = analyze_interleaved(&[], 2).unwrap();
        assert_eq!(stats.frames, 0);
        assert_eq!(stats.peak, 0.0);
        assert_eq!(stats.rms, 0.0);
    }
}


/// NIQ's ordered channel mixer and ten-slot insert chain.
pub mod mixer;

/// Selected Lemon Studio DSP modules reused under their original GPL-3.0-or-later notices.
pub mod lemon_dsp {
    pub mod glide;
    pub mod level;
    pub mod mixer;
    pub mod soft_clipper;
}

/// Apply Lemon Studio's stereo mixer fader matrix to an interleaved stereo channel.
/// Volume uses the original 0..16000 scale (12800 = unity); pan uses -6400..6400.
pub fn apply_lemon_channel_fader(
    samples: &mut [f32],
    volume: i32,
    pan: i32,
    stereo_separation: i32,
    enabled: bool,
) -> Result<(), AudioError> {
    validate_layout(samples.len(), 2)?;
    let [ll, rl, rr, lr] = lemon_dsp::mixer::fader_matrix(
        volume,
        pan,
        stereo_separation,
        enabled,
    );
    for frame in samples.chunks_exact_mut(2) {
        let left = frame[0];
        let right = frame[1];
        frame[0] = ll * left + rl * right;
        frame[1] = rr * right + lr * left;
    }
    Ok(())
}


#[cfg(test)]
mod lemon_mixer_integration_tests {
    use super::*;

    #[test]
    fn default_center_fader_preserves_stereo_audio() {
        let mut audio = [0.25, -0.5, 0.75, 0.125];
        apply_lemon_channel_fader(&mut audio, 12800, 0, 0, true).unwrap();
        for (actual, expected) in audio.iter().zip([0.25, -0.5, 0.75, 0.125]) {
            assert!((actual - expected).abs() < 1e-6);
        }
    }

    #[test]
    fn disabled_fader_mutes_both_channels() {
        let mut audio = [0.25, -0.5, 0.75, 0.125];
        apply_lemon_channel_fader(&mut audio, 12800, 0, 0, false).unwrap();
        assert_eq!(audio, [0.0; 4]);
    }

    #[test]
    fn fader_rejects_non_stereo_buffer() {
        let mut audio = [0.25, -0.5, 0.75];
        assert_eq!(
            apply_lemon_channel_fader(&mut audio, 12800, 0, 0, true),
            Err(AudioError::MisalignedBuffer)
        );
    }
}


/// Process an interleaved audio channel with Lemon Studio's soft-clipper curve.
pub fn apply_lemon_soft_clipper(
    samples: &mut [f32],
    channels: usize,
    threshold: i32,
    post_gain: i32,
) -> Result<(), AudioError> {
    validate_layout(samples.len(), channels)?;
    let settings = lemon_dsp::soft_clipper::Settings { v: [threshold, post_gain] };
    let clipper = lemon_dsp::soft_clipper::SoftClipper::with_settings(&settings);
    for sample in samples.iter_mut() {
        *sample = clipper.sample(*sample);
    }
    Ok(())
}

#[cfg(test)]
mod lemon_soft_clipper_integration_tests {
    use super::*;

    #[test]
    fn default_soft_clipper_preserves_audio_below_threshold() {
        let mut audio = [0.25, -0.5, 0.7, -0.75];
        apply_lemon_soft_clipper(&mut audio, 2, 100, 128).unwrap();
        assert_eq!(audio, [0.25, -0.5, 0.7, -0.75]);
    }

    #[test]
    fn soft_clipper_limits_hot_samples_without_hard_clipping() {
        let mut audio = [1.0, -1.0, 2.0, -2.0];
        apply_lemon_soft_clipper(&mut audio, 2, 100, 128).unwrap();
        assert!(audio[0] > 0.9 && audio[0] < 1.0);
        assert_eq!(audio[0], -audio[1]);
        assert!(audio[2] > audio[0] && audio[2] < 1.0);
        assert_eq!(audio[2], -audio[3]);
    }
}
