function cleanCellValue(rawVal) {
  if (!rawVal) return '';
  let s = rawVal
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeCellValues(xml) {
  if (!xml) return '';
  // Match any value="..." inside mxCell and sanitize it
  return xml.replace(/\bvalue="([\s\S]*?)"(?=\s+(?:style|vertex|edge|parent|source|target|id|\/|>))/gi, (match, val) => {
    return `value="${cleanCellValue(val)}"`;
  });
}

const testXml = `<mxfile host="app.diagrams.net"><diagram><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="<b>Water Quality Sensors</b><br/><font color="#ffffff">ESP32</font>" style="rounded=1;html=1;" vertex="1" parent="1"><mxGeometry x="100" y="100" width="160" height="80" as="geometry"/></mxCell><mxCell id="3" value="Cleaning & Actuation System" style="rounded=1;html=1;" vertex="1" parent="1"><mxGeometry x="350" y="100" width="160" height="80" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`;

console.log('Sanitized testXml:\n', sanitizeCellValues(testXml));
