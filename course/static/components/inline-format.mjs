export function appendFormattedText(parent, text) {
  const doc = parent.ownerDocument;
  const tokens = String(text || "").split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  tokens.forEach((part) => {
    if (!part) return;
    if (part.startsWith("`") && part.endsWith("`")) {
      const code = doc.createElement("code");
      code.textContent = part.slice(1, -1);
      parent.append(code);
    } else if (part.startsWith("**") && part.endsWith("**")) {
      const strong = doc.createElement("strong");
      strong.textContent = part.slice(2, -2);
      parent.append(strong);
    } else {
      parent.append(doc.createTextNode(part));
    }
  });
  return parent;
}
