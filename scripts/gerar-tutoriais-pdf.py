"""Gera os dois tutoriais em PDF (usuário e administrador) a partir do conteúdo compartilhado."""
import re, json, subprocess
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import Image, ImageDraw, ImageFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image as RLImage, Table, TableStyle, KeepTogether
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
root=Path(__file__).resolve().parents[1]
shots=root/'scripts/tutorial-capturas'
fp={}
for name,pat in [('Guide','DejaVu Sans'),('GuideBold','DejaVu Sans:bold')]:
    fp[name]=subprocess.check_output(['fc-match','-f','%{file}',pat],text=True).strip(); pdfmetrics.registerFont(TTFont(name,fp[name]))
st=getSampleStyleSheet()
for k in st.byName: st[k].fontName='Guide'
st['Title'].fontName='GuideBold'; st['Title'].fontSize=22; st['Title'].leading=28
st['Heading1'].fontName='GuideBold'; st['Heading1'].fontSize=15; st['Heading1'].leading=20; st['Heading1'].textColor=colors.HexColor('#1b3a5c')
st['Normal'].fontSize=10; st['Normal'].leading=15; st['Normal'].spaceAfter=6
st.add(ParagraphStyle('Warn',parent=st['Normal'],backColor=colors.HexColor('#fbf3e4'),borderPadding=6,spaceBefore=4))
admin_src=(root/'src/lib/admin-tutorial-content.ts').read_text()
date=re.search(r'TUTORIAL_LAST_UPDATED = "([^"]+)"',admin_src).group(1)
def footer(c,d):
    c.setFont('Guide',8);c.setFillColor(colors.HexColor('#535b55'));c.drawString(42,25,'Portal DEJEM e Delegada • '+date+' • dados pessoais fictícios');c.drawRightString(A4[0]-42,25,str(d.page))
def img(path,maxw,maxh):
    w,h=Image.open(path).size; s=min(maxw/w,maxh/h); return RLImage(str(path),w*s,h*s)
def side(image,texts):
    t=Table([[image,texts]],colWidths=[230,280]); t.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP')])); return t
def build(out,title,flow):
    SimpleDocTemplate(str(out),pagesize=A4,rightMargin=42,leftMargin=42,topMargin=42,bottomMargin=46,title=title,author='Portal DEJEM e Delegada').build(flow,onFirstPage=footer,onLaterPages=footer)
    print(out.name,out.stat().st_size)
# ---------- Tutorial 1: usuário ----------
U=shots/'usuario'
PASSOS=[
 ('Acesso ao formulário','00',['Abra o link do seu batalhão enviado pela administração.','Informe seu RE e o ID da escala do SICOORDOP.','Toque em "Baixar escala e continuar". Os policiais da escala são importados automaticamente.','Preencha durante o serviço e envie apenas ao final: depois de enviado não é possível editar.']),
 ('Etapa 1 — Identificação','01',['O tipo de serviço é identificado automaticamente pela escala.','Confira número da escala, OPM, data e horários antes de tocar em Próximo.']),
 ('Etapa 2 — Equipe','02',['Marque o Encarregado / Chefe de Escala.','Para cada policial presente, toque no nome de guerra (QRA), informe o telefone com DDD e colete a assinatura em "Assinar".','Quem não compareceu deve ser marcado como Ausente; telefone e assinatura ficam dispensados.']),
 ('Etapa 3 — Histórico','03',['Descreva as atividades e ocorrências do serviço.','Havendo falta ou atraso, informe o número do Processo SEI da parte confeccionada.']),
 ('Etapa 4 — Observações','04',['Registre remanejamentos ou alterações das equipes durante o turno.','Se não houve alteração, o campo pode ficar em branco.']),
 ('Etapa 5 — Distribuição: tipo de equipe','05',['Escolha "Viatura 4 rodas" (vários policiais por viatura) ou "Motos" (um policial por moto).']),
 ('Etapa 5 — Selecionar os policiais','05add',['Toque em "Adicionar policial" e marque os integrantes da equipe.','Toque em Concluir para voltar.']),
 ('Etapa 5 — Equipe montada','05b',['Informe o prefixo da viatura e o Local de Emprego (CPP).','Use "Criar outra equipe" quando houver mais viaturas. O contador mostra quantos policiais já foram atribuídos.']),
 ('Etapa 6 — Mapa Força e Protocolo','06',['Informe os números do MAPA FORÇA e do PROTOCOLO DE RESULTADO do SICOORDOP.','Se o SICOORDOP estiver fora do ar, use "Marcar SICOORDOP como indisponível" e escreva a justificativa.']),
 ('Etapa 7 — Revisão final','07',['Leia o aviso de envio final e confira os blocos.','Use "Editar" em qualquer bloco para voltar à etapa correspondente.']),
 ('Etapa 7 — Conferência dos dados','07_700',['Confira equipe, assinaturas, histórico, observações e distribuição.']),
 ('Etapa 7 — Pré-visualizar e enviar','07_1400',['Toque em "Pré-visualizar PDF" para gerar o documento com a escala e o relatório.','Confira o PDF e confirme o envio. Depois, baixe o PDF final.']),
]
f=[Paragraph('Portal DEJEM e Delegada',st['Title']),Paragraph('Tutorial 1 — Como preencher e enviar o relatório',st['Heading1']),Paragraph('Atualizado em '+date+'. Imagens da versão atual do sistema; nomes, RE e telefones foram substituídos por dados fictícios.',st['Normal']),Spacer(1,6)]
for i,(t,n,tips) in enumerate(PASSOS):
    if i and i%2==0: f.append(PageBreak())
    elif i: f.append(Spacer(1,14))
    f.append(Paragraph(escape(t),st['Heading1']))
    f.append(side(img(U/f'{n}.png',200,340 if i else 300),[Paragraph(f'{j}. '+escape(x),st['Normal']) for j,x in enumerate(tips,1)]))
build(root/'public/downloads/tutorial-usuario.pdf','Tutorial do usuário — Portal DEJEM e Delegada',f)
# ---------- Tutorial 2: administrador ----------
blocks=re.split(r'\n  \{\n    id:',admin_src)[1:]
secs=[]
for b in blocks:
    one=lambda k:(lambda m: json.loads(m.group(1)) if m else '')(re.search(r'\b'+k+r':\s*("(?:[^"\\]|\\.)*")',b))
    arr=lambda k:(lambda m:[json.loads(x) for x in re.findall(r'"(?:[^"\\]|\\.)*"',m.group(1))] if m else [])(re.search(r'\b'+k+r':\s*\[([\s\S]*?)\]',b))
    secs.append((one('title'),one('summary'),arr('steps'),arr('warnings')))
F=lambda n,s:ImageFont.truetype(fp[n],s)
MENU=['Visão Geral','Relatórios Recebidos','Escalas Importadas','Estatísticas','Configurações','Tutoriais']
ROWS={'Relat':[('DJ-2026-0001','DEJEM Trânsito','2 ausentes'),('DJ-2026-0002','Delegada','Baixado'),('DJ-2026-0003','DEJEM RPM','Novo')],
 'Escala':[('DJ-2026-0010','DEJEM Trânsito','Nova'),('DJ-2026-0011','Delegada','Atualizada'),('DJ-2026-0012','DEJEM RPM','Anterior')],
 'Unidade':[('1º BPM Exemplo','/1bpm-exemplo','Ativa'),('2º BPM Exemplo','/2bpm-exemplo','Ativa'),('3º BPM Exemplo','/3bpm-exemplo','Inativa')],
 'Admin':[('Sd PM Fulano','fulano@exemplo.com','Admin'),('Cb PM Beltrano','beltrano@exemplo.com','Admin'),('Sgt PM Ciclano','ciclano@exemplo.com','Superadmin')]}
def mock(i,title):
    W,H=1200,620; im=Image.new('RGB',(W,H),'#f3f5f8'); d=ImageDraw.Draw(im)
    d.rectangle([0,0,W,56],fill='#1b3a5c'); d.text((24,16),'Portal DEJEM e Delegada — Painel',font=F('GuideBold',22),fill='white')
    d.rectangle([0,56,250,H],fill='white')
    act='Tutoriais'
    for k,m in enumerate(MENU):
        if any(w in title for w in m.split()[:1]) : act=m
    if title.startswith(('Grupos','Tipos','Locais','Documentos','Administradores','Unidades','Identidade','Log')): act='Configurações'
    for k,m in enumerate(MENU):
        y=80+k*48
        if m==act: d.rounded_rectangle([12,y-8,238,y+32],8,fill='#e3ecf6')
        d.text((28,y),m,font=F('Guide',18),fill='#1b3a5c')
    d.text((280,80),title,font=F('GuideBold',28),fill='#14243a')
    key=next((k for k in ROWS if k in title),None) or ('Relat' if 'relat' in title.lower() else 'Escala')
    d.rounded_rectangle([280,135,560,175],8,fill='white',outline='#c8d2de'); d.text((295,145),'Buscar...',font=F('Guide',16),fill='#8a94a0')
    for k,lab in enumerate(['Filtrar','Ausentes','Não baixados']): d.rounded_rectangle([580+k*150,135,715+k*150,175],8,fill='#e3ecf6'); d.text((595+k*150,145),lab,font=F('Guide',16),fill='#1b3a5c')
    for r,row in enumerate(ROWS[key]):
        y=200+r*110; d.rounded_rectangle([280,y,1170,y+95],12,fill='white',outline='#d5dce5')
        d.text((305,y+18),row[0],font=F('GuideBold',20),fill='#14243a'); d.text((305,y+52),row[1],font=F('Guide',17),fill='#4b5563')
        col='#c0392b' if 'ausente' in row[2] else '#1f7a4d'
        d.rounded_rectangle([830,y+28,980,y+66],18,outline=col,width=2); d.text((850,y+36),row[2],font=F('Guide',16),fill=col)
        d.rounded_rectangle([1000,y+26,1150,y+68],8,fill='#1b3a5c'); d.text((1030,y+36),'Abrir',font=F('GuideBold',17),fill='white')
    p=Path('/tmp')/f'admin-mock-{i}.png'; im.save(p); return p
A=shots/'admin'
TELAS={'Visão geral':'visao','Escalas Importadas':'escalas','Grupos':'grupos','Relatórios Recebidos':'relatorios','Completar':'relatorios','Dashboard':'estatisticas','Tipos de Serviço':'subtipos','Locais':'cpplocais','Documentos CPP':'cpp','Administradores':'usuarios','Unidades':'config','Identidade':'identidade','Navegação':'config','Expurgo':'visao','Segurança':'visao','Dicas':'tutorial','Log':'parselog'}
def tela(t):
    for k,v in TELAS.items():
        if t.startswith(k): return A/f'{v}.png'
    return A/'visao.png'
f=[Paragraph('Portal DEJEM e Delegada',st['Title']),Paragraph('Tutorial 2 — Como usar o painel do administrador',st['Heading1']),Paragraph('Atualizado em '+date+'. Imagens da versão atual do painel (conta do 55º BPM/I); e-mails, nomes e RE foram mascarados.',st['Normal']),Spacer(1,8),Paragraph('Sumário',st['Heading1'])]
for i,(t,*_) in enumerate(secs,1): f.append(Paragraph(f'{i}. {escape(t)}',st['Normal']))
for i,(t,summ,stp,warn) in enumerate(secs,1):
    f.append(PageBreak())
    f.append(KeepTogether([Paragraph(f'{i}. {escape(t)}',st['Heading1']),Paragraph(escape(summ),st['Normal']),img(tela(t),510,320),Spacer(1,8)]))
    for j,x in enumerate(stp,1): f.append(Paragraph(f'<b>{j}.</b> {escape(x)}',st['Normal']))
    for w in warn: f.append(Paragraph('<b>Atenção:</b> '+escape(w),st['Warn']))
build(root/'public/downloads/tutorial-administrador.pdf','Tutorial do administrador — Portal DEJEM e Delegada',f)
