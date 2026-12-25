export default function Offline() {
  return (
    <div className="screen stack center">
      <div className="brand"><div className="logo">🐾</div><h1>אין חיבור כרגע</h1></div>
      <p className="muted">אפשר לקרוא הוראות שכבר נטענו ולשמור טיוטות. סנכרון, תמלול וניתוח AI יחזרו כשהחיבור יחזור.</p>
      <a className="btn primary" href="/today">נסו שוב</a>
    </div>
  );
}
