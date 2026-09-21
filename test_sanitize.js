function cleanCellValue(rawVal) {
  if (!rawVal) return '';
  // Step 1: Decode existing entities to normalize to raw text
  let s = rawVal
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

  // Step 2: Safely re-encode to valid XML attribute entities
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const t1 = '<b>Water Quality</b><br/><font color="#fff">ESP32</font>';
console.log('T1 (raw HTML):', cleanCellValue(t1));

const t2 = '&lt;b&gt;Water Quality&lt;/b&gt;&lt;br/&gt;&lt;font color=&quot;#fff&quot;&gt;ESP32&lt;/font&gt;';
console.log('T2 (already escaped):', cleanCellValue(t2));

const t3 = 'Water Monitoring & Cleaning';
console.log('T3 (ampersand):', cleanCellValue(t3));

console.log('Match T1 === T2:', cleanCellValue(t1) === cleanCellValue(t2));
