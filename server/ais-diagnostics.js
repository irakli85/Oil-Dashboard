export function createAisDiagnostics(apiKey, logger = console) {
  const counts = {
    positionReports: 0,
    staticReports: 0,
    confirmations: 0,
    providerErrors: 0,
    otherMessages: 0,
    invalidMessages: 0,
    accepted: 0,
    outOfRange: 0,
    dismissed: 0,
    ignored: 0,
    processingErrors: 0,
  };
  let lastMessageAt = null;

  const safeText = (value) => {
    const text = String(value ?? '');
    return (apiKey ? text.split(apiKey).join('[redacted]') : text).slice(0, 500);
  };

  return {
    received(event) {
      lastMessageAt = new Date().toISOString();
      const providerError = event?.error ?? event?.Error;
      if (providerError != null) {
        counts.providerErrors++;
        logger.error('[ais provider error]', typeof providerError === 'string' ? safeText(providerError) : 'Provider returned an error');
      } else if (event?.MessageType === 'SubscriptionConfirmation') {
        counts.confirmations++;
        logger.info('[ais subscription] confirmed');
      } else if (event?.MessageType === 'PositionReport') {
        counts.positionReports++;
      } else if (event?.MessageType === 'ShipStaticData') {
        counts.staticReports++;
      } else {
        counts.otherMessages++;
      }
    },
    invalid() {
      counts.invalidMessages++;
      logger.error('[ais message] Invalid JSON received');
    },
    result(outcome) {
      counts[outcome]++;
    },
    socketError(error) {
      logger.error('[ais socket error]', safeText(error?.message || error));
    },
    closed(code, reason) {
      logger.warn('[ais socket] closed', { code, reason: safeText(reason?.toString()), reconnectInMs: 5000 });
    },
    summary(connected, vesselCount) {
      logger.info('[ais stream summary]', { connected, lastMessageAt, vesselCount, ...counts });
      for (const key of Object.keys(counts)) counts[key] = 0;
    },
  };
}
