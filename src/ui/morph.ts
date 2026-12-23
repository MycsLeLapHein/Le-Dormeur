/**
 * Met à jour le DOM sans recréer les éléments inchangés, pour qu'un appui du doigt
 * ne soit pas perdu quand l'écran se rafraîchit.
 */
export function morph(target: Element, html: string): void {
  const template = document.createElement('template');
  template.innerHTML = html;
  patch(target, template.content);
}

function patch(target: Node, source: Node): void {
  const from = Array.from(target.childNodes);
  const to = Array.from(source.childNodes);
  to.forEach((next, i) => {
    const current = from[i];
    if (!current) target.appendChild(next);
    else if (current.nodeName !== next.nodeName) target.replaceChild(next, current);
    else if (current instanceof Element && next instanceof Element) {
      for (const { name } of Array.from(current.attributes)) if (!next.hasAttribute(name)) current.removeAttribute(name);
      for (const { name, value } of Array.from(next.attributes)) if (current.getAttribute(name) !== value) current.setAttribute(name, value);
      // Le contenu d'une zone de texte appartient au joueur.
      if (current.nodeName !== 'TEXTAREA') patch(current, next);
    } else if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
  });
  for (const extra of from.slice(to.length)) target.removeChild(extra);
}
