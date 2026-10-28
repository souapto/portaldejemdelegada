"""Generate the app's static tutorial from its shared TypeScript source."""
import re, json, subprocess, hashlib
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, KeepTogether
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
root = Path(__file__).resolve().parents[1]
source = (root / 'src/lib/admin-tutorial-content.ts').read_text()
for name, pattern in [('Guide', 'DejaVu Sans'), ('GuideBold', 'DejaVu Sans:bold')]:
    font = subprocess.check_output(['fc-match', '-f', '%{file}', pattern], text=True).strip()
    pdfmetrics.registerFont(TTFont(name, font))
styles = getSampleStyleSheet()
for key in styles.byName: styles[key].fontName='Guide'
styles['Title'].fontName='GuideBold'; styles['Title'].fontSize=23; styles['Title'].leading=30
styles['Heading1'].fontName='GuideBold'; styles['Heading1'].fontSize=15; styles['Heading1'].leading=21
styles['Normal'].fontSize=10; styles['Normal'].leading=16; styles['Normal'].spaceAfter=8
styles.add(ParagraphStyle('WarningGuide', parent=styles['Normal'], borderPadding=8, backColor=colors.HexColor('#eef4ef'), spaceBefore=5))
date = re.search(r'TUTORIAL_LAST_UPDATED = "([^"]+)"', source).group(1)
blocks = re.split(r'\n  \{\n    id:', source)[1:]
sections=[]
for b in blocks:
    def single(k):
        m=re.search(r'\b'+k+r':\s*("(?:[^"\\]|\\.)*")',b)
        return json.loads(m.group(1)) if m else ''
    def arr(k):
        m=re.search(r'\b'+k+r':\s*\[([\s\S]*?)\]',b)
        return [json.loads(x) for x in re.findall(r'"(?:[^"\\]|\\.)*"',m.group(1))] if m else []
    sections.append((single('title'),single('summary'),arr('steps'),arr('warnings')))
flow=[Paragraph('Portal DEJEM e Delegada',styles['Title']),Spacer(1,12),Paragraph('Tutorial do painel administrativo',styles['Heading1']),Paragraph('Atualizado em '+date,styles['Normal']),Paragraph('Guia das operações, cadastros e administração por batalhão.',styles['Normal']),Spacer(1,12),Paragraph('Sumário',styles['Heading1'])]
for i,(t,*_) in enumerate(sections,1): flow.append(Paragraph(f'{i}. {escape(t)}',styles['Normal']))
flow.append(PageBreak())
for i,(title,summary,steps,warnings) in enumerate(sections,1):
    if i in (4,5,6,9,12,16): flow.append(PageBreak())
    flow.append(KeepTogether([Paragraph(f'{i}. {escape(title)}',styles['Heading1']),Paragraph(escape(summary),styles['Normal'])]))
    for j,step in enumerate(steps,1):flow.append(Paragraph(f'<b>{j}.</b> {escape(step)}',styles['Normal']))
    for w in warnings:flow.append(Paragraph('<b>Atenção:</b> '+escape(w),styles['WarningGuide']))
    flow.append(Spacer(1,14))
def footer(c,d):
    c.setFont('Guide',8);c.setFillColor(colors.HexColor('#535b55'));c.drawString(42,25,'Portal DEJEM e Delegada • '+date);c.drawRightString(A4[0]-42,25,str(d.page))
out=root/'public/downloads/tutorial-administrativo.pdf'
out.parent.mkdir(parents=True,exist_ok=True)
SimpleDocTemplate(str(out),pagesize=A4,rightMargin=42,leftMargin=42,topMargin=42,bottomMargin=46,title='Tutorial administrativo — Portal DEJEM e Delegada',author='Portal DEJEM e Delegada').build(flow,onFirstPage=footer,onLaterPages=footer)
print(f'Generated {len(sections)} sections; {out.stat().st_size} bytes; source {hashlib.sha256(source.encode()).hexdigest()[:12]}')
