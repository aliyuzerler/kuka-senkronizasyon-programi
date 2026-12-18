# Veri sözleşmeleri
RobotProfile: id, controllerFamily, kssVersion, modelId, capabilities, source.
Telemetry: robotId, sequence, simTimeNs, receiveTimeNs, jointRad[], tcpPose, mode, quality.

Faz 06'da çalışan sanal telemetri şeması ve bilinmeyen fiziksel alanların `null` kullanımı [Faz 06 sözleşmesinde](FAZ-06-SOZLESME.md) tanımlanır. Bu genel alan listesi gerçek kontrolör verisi sağlandığı anlamına gelmez.
Trajectory: id, frameId, samples, duration, limits, modelHash.
Scenario: seed, robotProfiles, baseTransforms, payload, networkFaults, expectedMetrics.
ArchiveManifest: controllerId, version, sha256, source, timestamp.
Tüm şemalar sürümlü; eksik veya eski veri açıkça işaretlenir.
