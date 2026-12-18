// Curated public observations are deliberately separate from the fictional state machine.
const PublicCase=(()=>{
  const shop='https://www.fahrtraum.at/shop/';
  const pages={Shop:shop,'Terms':shop+'agb_oesterreich/','Model cars':shop+'produkt-kategorie/modellautos_gross/',Shipping:shop+'versandkosten/'};
  const ris=id=>'https://www.ris.bka.gv.at/Dokumente/Bundesnormen/'+id+'/'+id+'.html';
  const date='2014-06-13';
  const topics=[
    {name:'Withdrawal period',where:'Terms · clause 8',title:'7 working days',quote:'7 Werktagen',
     text:'The terms count working days after receipt of the goods and exclude Saturdays.',
     norm:'§ 11 FAGG',source:ris('NOR40162337'),effectiveFrom:date,benchmark:'14 calendar days',
     rule:'For an eligible order of one standard item, the usual withdrawal period is 14 days from receipt.',
     status:'Text mismatch',next:'Check the withdrawal period shown in the terms and in the order confirmation.'},
    {name:'Online withdrawal',where:'Four public pages',title:'No clear link found',quote:null,
     text:'Clause 8 gives a return address. We could not identify a dedicated withdrawal action in the HTML of the four pages reviewed.',
     notice:'§ 4(1)(8) FAGG',noticeSource:ris('NOR40279253'),dateSource:ris('NOR40279262'),norm:'§ 13a FAGG',source:ris('NOR40279256'),effectiveFrom:'2026-10-01',benchmark:'An accessible action',
     rule:'For eligible contracts from 1 October 2026, explain where to withdraw before purchase. Keep the online action easy to find throughout the withdrawal period.',
     status:'Cannot determine',next:'Where can shoppers withdraw? Verify the pre-order instructions, submission, confirmation and receipt.'},
    {name:'Delivery risk',where:'Terms · clause 4',title:'Risk during shipping',quote:'Gefahr und Risiko des Kunden',
     text:'The terms describe a carrier chosen by the seller and put transit risk on the customer.',
     norm:'§ 7b KSchG',source:ris('NOR40162143'),effectiveFrom:date,benchmark:'Risk at delivery',
     rule:'For seller-arranged shipping, risk generally passes at delivery to the consumer or their designated recipient. A carrier independently hired by the buyer can change this.',
     status:'Review needed',next:'Verify who arranges delivery and compare the terms with the actual shipping options.'},
    {name:'Return packaging',where:'Terms · clauses 4 and 8',title:'Preferred or required?',quote:'möglichst in Originalverpackung',quote2:'ist die Originalverpackung zu benutzen',
     text:'Clause 4 requests the original packaging where possible. Clause 8 uses mandatory wording.',
     norm:'§ 15(4–5) FAGG',source:ris('NOR40162341'),effectiveFrom:date,benchmark:'Check for loss of value',
     rule:'Original packaging is generally optional for a withdrawal. Missing packaging can matter if it contributes to the product’s value.',
     guide:'https://www.ombudsstelle.at/widerruf-und-rueckgabe/muss-ich-das-produkt-in-originalverpackung-zurueckschicken/',
     status:'Mixed instructions',next:'Clarify whether a return without the original box is accepted. Review any loss of value separately.'}
  ];
  function read(){
    return JSON.parse(JSON.stringify({schema:'law.lock/public-review/v1',mode:'public_snapshot',observed:'2026-12-18',
      project:'fahr(T)raum',jurisdiction:'AT',origin:'web',termsDate:'2014-01-02',pages,
      scope:'Public HTML and links. No orders, accounts, private links, rendered checkout or code inspected. No affiliation or determination of legal liability.',
      scenario:'A standard non-custom model car ordered online by an Austrian consumer with a right of withdrawal.',
      report:topics,issue:null,pullRequest:null,repository:null,
      permissions:{write:false,autoMerge:false,contact:false,legalAdvice:false}}));
  }
  function check(input){
    const t=String(input).normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
    // Deliberately narrow matching. A phrase is evidence of words only.
    const section=t.match(/8\.\s*widerrufs[-–]?\s*und rücktrittsrecht im fernabsatz[\s\S]*?(?=9\.\s*datenschutz|$)/u);
    const period=section?section[0]:t;
    const short=/\b(?:7|sieben) werktagen?\b/.test(period);
    const usual=/\b(?:14|vierzehn) (?:kalender)?tagen?\b/.test(period);
    const action=/(?:vertrag|bestellung|kauf) (?:jetzt )?widerrufen|widerruf (?:erklären|bestätigen|starten)|(?:jetzt|hier) widerrufen|rücktritt erklären/.test(t);
    const transit=t.includes('gefahr und risiko des kunden');
    const preferred=t.includes('möglichst in originalverpackung');
    const required=t.includes('ist die originalverpackung zu benutzen');
    return [
      short&&usual?'Both 7 working days and 14 days appear. Check what each deadline covers.':short?(section?'Found 7 working days in clause 8. Compare with § 11.':'Found a 7-working-day phrase. Verify that it concerns withdrawal.'):usual?'Found a 14-day phrase. Check whether it refers to withdrawal.':null,
      action?'Possible withdrawal wording found. Check if it actually opens a form.':'No familiar action label found. Text alone cannot establish whether a function exists.',
      transit?'Found the customer-risk phrase. Confirm who selects the carrier.':null,
      preferred&&required?'Both packaging phrases found. Compare clauses 4 and 8.':preferred||required?'One packaging phrase found. Check both clauses.':null
    ];
  }
  return Object.freeze({read,check});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PublicCase;
