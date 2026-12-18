const SOURCE = Object.freeze({
  krc2: 'https://my.kuka.com/s/product/krc-upgrade-profinet-23/01t58000003cPjeAAE?language=en_US',
  krc4: 'https://my.kuka.com/s/product/kukaprofinet-s-50/01t58000005qXnzAAE?language=en_US',
  eki: 'https://www.kuka.com/kss'
})

const FIELDS = Object.freeze(['schemaVersion', 'robotId', 'controllerFamily', 'kssVersion', 'optionPackage', 'optionVersion', 'protocolSpecRef', 'engineerReviewRef'])

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== [...FIELDS].sort().join(',') || request.schemaVersion !== 1 ||
      typeof request.robotId !== 'string' || !/^R0[1-6]$/.test(request.robotId) ||
      !['unknown', 'KRC2', 'KRC4'].includes(request.controllerFamily)) throw new Error('Invalid feasibility request')
  for (const field of ['kssVersion', 'optionPackage', 'optionVersion', 'protocolSpecRef', 'engineerReviewRef']) {
    if (typeof request[field] !== 'string' || request[field].length > 160 || /[\x00-\x1f]/.test(request[field])) throw new Error('Invalid feasibility request')
  }
}

function assess(request, profile) {
  validate(request)
  const missing = []
  if (!profile?.ipAddress) missing.push('Kayıtlı IPv4 adresi')
  if (!profile?.tcpPort) missing.push('Belgeli TCP servis portu')
  if (request.controllerFamily === 'unknown') missing.push('Kontrolör ailesi')
  if (!request.kssVersion.trim()) missing.push('Kontrolörde doğrulanmış KSS sürümü')
  if (!request.optionPackage.trim() || !request.optionVersion.trim()) missing.push('Kurulu ve lisanslı opsiyon paketi ile sürümü')
  if (!request.protocolSpecRef.trim()) missing.push('Uygulama protokolü ve salt okunur veri sözleşmesi belgesi')
  if (!request.engineerReviewRef.trim()) missing.push('Yetkili mühendis inceleme kaydı')

  const publishedExamples = []
  if (request.controllerFamily === 'KRC2' && ['5.5', '5.6'].includes(request.kssVersion.trim()) &&
      request.optionPackage.trim().toUpperCase() === 'KR C2 PROFINET' && request.optionVersion.trim() === '2.3') {
    publishedExamples.push({ label: 'KR C2 PROFINET 2.3 / KSS 5.5–5.6 ürün belgesi', url: SOURCE.krc2 })
  }
  if (request.controllerFamily === 'KRC4' && request.kssVersion.trim() === '8.6' &&
      request.optionPackage.trim().toUpperCase() === 'KUKA.PROFINET -/S' && request.optionVersion.trim() === '5.0') {
    publishedExamples.push({ label: 'KUKA.PROFINET -/S 5.0 / KSS 8.6 ürün belgesi', url: SOURCE.krc4 })
  }
  if (request.optionPackage.toLowerCase().includes('ethernetkrl')) {
    publishedExamples.push({ label: 'KUKA.EthernetKRL genel açıklaması', url: SOURCE.eki })
  }
  return {
    schemaVersion: 1,
    mode: 'feasibility_only',
    robotId: request.robotId,
    inventory: { ipAddress: profile?.ipAddress || null, tcpPort: profile?.tcpPort || null, profinetRole: profile?.profinetRole || 'unknown' },
    missing,
    publishedExamples,
    assessment: 'adapter_blocked',
    note: 'Girilen bilgiler ve genel ürün belgeleri, kurulu donanımı veya çalışır protokolü doğrulamaz.',
    capabilities: { tcpPortProbe: Boolean(profile?.ipAddress && profile?.tcpPort), applicationTelemetry: false, profinetIo: false, robotWrite: false, motion: false }
  }
}

module.exports = { validate, assess }
