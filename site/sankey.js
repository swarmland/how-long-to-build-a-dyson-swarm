const svgNamespace = 'http://www.w3.org/2000/svg';
const nodeWidth = 14;
function svgElement(tag, attributes) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

export function renderSankey(svg, quantities, layers, links) {
  const total = quantities[layers[0][0]];
  const widthOf = value => total ? value / total * 130 : 0;
  const nodes = new Map();
  const rectangles = [];
  for (const [index, layer] of layers.entries()) {
    const x = 12 + index * (424 / (layers.length - 1));
    let y = 11;
    for (const name of layer) {
      const height = widthOf(quantities[name]);
      nodes.set(name, { x, y, input: 0, output: 0 });
      if (height > 0) {
        rectangles.push(svgElement('rect', {
          x, y, width: nodeWidth, height, rx: 2, 'data-node': name
        }));
        y += height + 13;
      }
    }
  }
  const ribbons = [];
  for (const [source, target] of links) {
    const thickness = widthOf(quantities[target]);
    if (!thickness) continue;
    const start = nodes.get(source);
    const end = nodes.get(target);
    const x1 = start.x + nodeWidth;
    const x2 = end.x;
    const mid = (x1 + x2) / 2;
    const y1 = start.y + start.output;
    const y2 = end.y + end.input;
    ribbons.push(svgElement('path', {
      'data-flow': target,
      d: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2} V ${y2 + thickness}
          C ${mid} ${y2 + thickness}, ${mid} ${y1 + thickness}, ${x1} ${y1 + thickness} Z`
    }));
    start.output += thickness;
    end.input += thickness;
  }
  svg.replaceChildren(...ribbons, ...rectangles);
}

export function showQuantities(group, quantities, unit) {
  for (const value of group.querySelectorAll('[data-flow-value]')) {
    const quantity = quantities[value.dataset.flowValue];
    value.textContent = quantity.toExponential() + ' ' + unit;
  }
}
