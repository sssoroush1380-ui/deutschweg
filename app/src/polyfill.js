// For older Android WebViews (ts-fsrs uses Object.hasOwn, Chrome 93).
if (!Object.hasOwn) Object.hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
