import { escapeXmlAttribute } from './test_sanitize.js';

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
  let result = xml.replace(/\bvalue="([\s\S]*?)"(?=\s+(?:style|vertex|edge|parent|source|target|id|connectable|\/|>))/gi, (_match, val) => {
    return `value="${cleanCellValue(val)}"`;
  });

  result = result.replace(/\bvalue='([\s\S]*?)'(?=\s+(?:style|vertex|edge|parent|source|target|id|connectable|\/|>))/gi, (_match, val) => {
    return `value="${cleanCellValue(val)}"`;
  });

  result = result.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
  return result;
}

const complexXml = `<mxfile host="app.diagrams.net">
  <diagram id="test" name="Page-1">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1400" pageHeight="900" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="node1" value="<b>Water Quality Sensors</b><br/><font color="#ffffff" size="2">pH, Turbidity & TDS</font>" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#10b981;" vertex="1" parent="1">
          <mxGeometry x="100" y="100" width="200" height="90" as="geometry" />
        </mxCell>
        <mxCell id="node2" value="ESP32 Microcontroller<br/>& Edge Gateway" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="360" y="100" width="180" height="90" as="geometry" />
        </mxCell>
        <mxCell id="node3" value="Cleaning Actuators & Pumps" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="600" y="100" width="180" height="90" as="geometry" />
        </mxCell>
        <mxCell id="edge1" value="I2C / ADC Telemetry" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="node1" target="node2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="edge2" value="Relay Control (PWM)" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="node2" target="node3">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;

const cleaned = sanitizeCellValues(complexXml);
console.log('Cleaned XML output:\n', cleaned);
