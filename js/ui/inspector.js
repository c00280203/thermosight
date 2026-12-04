/**
 * Anomaly selection + detail rendering. Data and map-link builder are injected.
 */
export function createInspector({ markers, emptyState, detail, mapButtons, anomalies, mapLinks }) {
  const byId = new Map(anomalies.map((item) => [item.id, item]));

  markers.forEach((marker) => marker.addEventListener('click', () => select(marker.dataset.id)));

  function select(id) {
    const anomaly = byId.get(id);
    if (!anomaly) return;

    markers.forEach((m) => m.classList.toggle('active', m.dataset.id === id));
    emptyState.hidden = true;
    detail.hidden = false;

    setText('detailId', anomaly.id);
    setText('detailConfidence', anomaly.confidence);
    setText('detailType', anomaly.type);
    setText('detailDesc', anomaly.description);
    setText('detailDelta', anomaly.delta);
    setText('detailFlights', anomaly.stable);
    setText('detailArea', anomaly.area);
    setText('detailShape', anomaly.shape);
    setText('detailCoord', `${anomaly.lat.toFixed(4)}° N, ${anomaly.lng.toFixed(4)}° E`);

    mapButtons.replaceChildren();
    mapLinks(anomaly.lng, anomaly.lat, `ThermoSight ${anomaly.id}`).forEach(({ label, url }) => {
      const a = document.createElement('a');
      a.className = 'map-btn';
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = `${label} ↗`;
      mapButtons.appendChild(a);
    });
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }
}
