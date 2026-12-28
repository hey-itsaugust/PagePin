"""Regenerate fictional documents with PyMuPDF. Run from repository root."""
import fitz
from pathlib import Path
base=Path('dist/demo')
pages=[
('Case summary','Commercial division','The claimant, Hartwell Properties Ltd, entered into a development agreement with Mason Construction Ltd for the refurbishment of the former warehouse on Duke Street. The dispute concerns the dates of practical completion and the retention payment.'),
('Development agreement','Contract dated 18 March 2023','The contractor shall perform the works to the standard specified in Schedule Two. The employer shall provide reasonable access to the premises and shall appoint an independent surveyor to certify practical completion.'),
('Witness Statement','Eleanor Whitmore','I, Eleanor Whitmore, of 24 Bedford Square, London, am the project director of Hartwell Properties Ltd. I make this statement on behalf of the claimant.'),
('Site inspection report','Inspection by David Hall','The west elevation was inspected from ground level on 14 September. The joinery was complete, except for the two frames near the entrance. Water penetration was visible at the northern edge of the roof.'),
('Email correspondence','From Oliver Mason to the project team','We acknowledge receipt of the revised schedule. Our joinery contractor will return on Monday morning and requires access to the courtyard. Please arrange for the security gate to be unlocked by eight.'),
('Payment certificate','Certificate number PC-014','An interim sum of thirty thousand pounds has been certified against the mechanical installation. A retention of five per cent applies under clause fourteen. The attached calculation includes the additional labour for the central staircase.'),
('Schedule of works','Phase three milestones','Electrical testing is planned for the first week of October. Decorating may begin once the floor coverings have been protected. A separate crew is required to replace the cracked tiles and clean the east stairwell.'),
('Meeting minutes','Progress meeting at Duke Street','The chairman opened the meeting at ten fifteen. The site manager requested an extension due to the delay in receiving replacement stone. The quantity surveyor agreed to circulate a revised estimate before Friday.'),
('Expert opinion','Report of Dr Robert Field','I have examined the original drawings and the photographs of the external wall. In my opinion the damage is consistent with prolonged exposure to moisture through a narrow gap in the flashing.'),
('Notice of delay','Formal notice under clause eight','The structural steel supplier has reported an interruption in production. We anticipate that the revised shipment will arrive fourteen days after the agreed delivery date. We reserve our position on the resulting costs.'),
('Invoice 2048','Mason Construction accounts','Invoice for the supply and installation of bespoke oak panels in the reception area. Total due after discount is twelve thousand pounds. Please quote the invoice number on all remittance advice.'),
('Letter before action','Sent by recorded delivery','Our client requests payment of the outstanding balance within twenty one days. All rights are reserved. Copies of the correspondence and supporting documents will be made available for inspection by appointment.'),
('Supplemental evidence','Newly submitted photographs','The enclosed photographs were taken by the night supervisor during the weekend closure of the property. They record the condition of the loading bay before the installation of the new gates.'),
('Delivery record','Depot register','The transport operator recorded receipt of six pallets of slate from the depot in Leeds. The third pallet was returned for repacking because the straps had broken during transit.')]
extra=['The facts and matters set out in this statement are within my own knowledge unless otherwise stated.','On 12 September 2023, I attended a meeting with Mr James Mason at the site office on Duke Street.','During that meeting, Mr Mason confirmed that the works would be completed by 30 September 2023.','I subsequently received a revised programme of works by email on 15 September 2023. A copy of that email is included in the hearing bundle.','I believe that the facts stated in this witness statement are true.']
def create(name,order,rev=False):
 doc=fitz.open()
 for n in order:
  p=doc.new_page(width=540,height=730)
  title,sub,body=pages[n-1]
  def text(x,y,s,size=14,font='tiro',gray=0.12):
   p.insert_text((x,y),s,fontname=font,fontsize=size,color=(gray,)*3)
  text(48,48,'IN THE HIGH COURT OF JUSTICE',10,'tibo')
  text(366,48,'Claim No. HT-2024-0182',10)
  p.draw_line((48,61),(492,61),width=.65)
  text(48,103,title,26,'tibo')
  text(48,131,('Statement of ' if n==3 else '')+sub,16,'tiit',.25)
  text(48,161,'Hartwell Properties Ltd v. Mason Construction Ltd',13,'tiro',.32)
  parts=[body]+(extra if n==3 else ['The original record was retained with the project documents at the registered office in London.','This copy is supplied for the purpose of the hearing and should be read with the relevant correspondence.'])
  if rev and n==4:parts.pop(1)
  y=205
  for j,para in enumerate(parts):
   text(48,y,str(j+1)+'.',16)
   line=''
   for word in para.split()+['']:
    if not word or fitz.get_text_length(line+' '+word,'tiro',16)>407:
     text(79,y,line,16);y+=23;line=word
    else:line=(line+' '+word).strip()
   y+=15
  p.draw_line((48,672),(492,672),width=.5)
  text(48,696,'FICTIONAL CASE     /     FOR DEMONSTRATION ONLY',9,'helv',.4)
 doc.set_page_labels([dict(startpage=0,prefix='B-' if rev else 'A-',style='D',firstpagenum=201 if rev else 101)])
 doc.save(base/(name+'.pdf'),deflate=True)
create('Original',range(1,13))
create('Revised',[1,2,13,5,4,3,7,8,8,14,10,9,11,12],True)
doc=fitz.open();doc.new_page().insert_text((50,75),'Hearing brief: see pp. 3-4, p. 6 and p. 8.')
doc.save(base/'Brief.pdf')
doc.save('tests/encrypted.pdf',encryption=fitz.PDF_ENCRYPT_AES_256,user_pw='test',owner_pw='owner')
img=doc[0].get_pixmap()
scan=fitz.open();scan.new_page().insert_image(doc[0].rect,pixmap=img);scan.save('tests/scan.pdf',deflate=True)
