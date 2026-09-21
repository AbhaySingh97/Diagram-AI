import { repairAndValidateXml, isValidXmlString, extractXmlFromResponse } from './src/services/xmlParser.js';

const sample1 = `<mxfile host="app.diagrams.net">
  <diagram id="test" name="Page-1">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1400" pageHeight="900" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="node1" value="<b>Water Monitoring</b><br/>Node" vertex="1" parent="1">
          <mxGeometry x="100" y="100" width="160" height="80" as="geometry" />
        </mxCell>
        <mxCell id="node2" value="Cleaning System" vertex="1" parent="1">
          <mxGeometry x="350" y="100" width="160" height="80" as="geometry" />
        </mxCell>
        <mxCell id="edge1" edge="1" parent="1" source="node1" target="node2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;

console.log('Sample 1 validity:', isValidXmlString(sample1));
const rep1 = repairAndValidateXml(sample1);
console.log('Sample 1 repaired validity:', isValidXmlString(rep1));
const rep2 = repairAndValidateXml(rep1);
console.log('Sample 1 double repaired validity:', isValidXmlString(rep2));

// Test unescaped quotes inside HTML in value
const sampleRawQuotes = `<mxfile host="app.diagrams.net"><diagram><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="<b>Water Quality Sensors</b><br/><font color="#ffffff">ESP32</font>" vertex="1" parent="1"><mxGeometry x="100" y="100" width="160" height="80" as="geometry"/></mxCell><mxCell id="3" value="Cleaning Actuators" vertex="1" parent="1"><mxGeometry x="350" y="100" width="160" height="80" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`;

console.log('\n--- Testing unescaped quotes in value ---');
const repQuotes = repairAndValidateXml(sampleRawQuotes);
console.log('Sample with raw quotes validity:', isValidXmlString(repQuotes));
console.log('Result XML:\n', repQuotes);
