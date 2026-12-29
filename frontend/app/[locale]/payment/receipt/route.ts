// A provider return must never load the marketing layout, analytics or replay scripts.
// Do not interpolate any query parameter into HTML or send the receipt in a GET.
export async function GET(
  _: Request,
  { params }: { params: Promise<{ locale: string }> },
) {
  const { locale } = await params;
  const fr = locale === "fr";
  const api = process.env.NEXT_PUBLIC_DJANGO_API_URL || "http://localhost:8000";
  return new Response(
    `<!doctype html>
<html lang="${fr ? "fr" : "en"}"><head>
<meta charset="utf-8"><meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>JoyFund · ${fr ? "Reçu" : "Receipt"}</title>
<style>
@font-face{font-family:Inter;src:url(/font/Inter.woff2)}
body{font:1rem/1.55 Inter,sans-serif;background:#f6faf7;color:#15372f;margin:0;padding:5vh 1rem}
main{max-width:32rem;margin:auto;padding:clamp(1.25rem,5vw,3rem);background:white;border-radius:20px;border-top:5px solid #086659}
strong,a{color:#086659}h1{font-size:1.45rem}button,a{display:block;font:inherit;font-weight:650;margin-top:1rem}
button{border:0;padding:.8rem 1rem;background:#daf6a7;border-radius:12px;cursor:pointer}
[hidden]{display:none}
</style></head><body><main><strong>JoyFund</strong>
<h1 aria-live="polite" id="state">${fr ? "Vérification du paiement" : "Checking payment"}</h1>
<p id="amount"></p><p id="hint">${fr ? "Ne payez pas une deuxième fois." : "Please don’t pay again."}</p>
<button id="check">${fr ? "Vérifier le paiement" : "Check payment status"}</button>
<a id="back" href="/${fr ? "fr" : "en"}">${fr ? "Retour à JoyFund" : "Return to JoyFund"}</a></main>
<script>
const url=new URL(location.href);
let receipt=url.searchParams.get('receipt');
history.replaceState(null,'',url.pathname);
const title=document.getElementById('state'), hint=document.getElementById('hint'),button=document.getElementById('check');
const back=document.getElementById('back'),fr=document.documentElement.lang==='fr';
try{
 if(url.search)sessionStorage.removeItem('joyfund:receipt');
 if(receipt&&receipt.length<=512)sessionStorage.setItem('joyfund:receipt',receipt);
 else if(!url.search)receipt=sessionStorage.getItem('joyfund:receipt');
 const path=sessionStorage.getItem('joyfund:return');
 if(path&&new URL(path,location.origin).origin===location.origin){
 back.href=path;back.textContent=fr?'Retour à mon don':'Return to my gift';
 }
}catch{}
let timer,delay=10000,checks=0;
async function verify(){
 clearTimeout(timer);button.disabled=true;
 let stop=false;
 try{
 if(!receipt||receipt.length>512){stop=true;throw Error()}
 const res=await fetch(${JSON.stringify(api + "/api/payments/v1/receipt/")},{method:'POST',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt}),signal:AbortSignal.timeout(20000)});
 if(!res.ok){stop=[404,410].includes(res.status);throw Error()}
 const {state,amount,currency}=await res.json();
 if(currency!=='XAF'||!Number.isSafeInteger(amount)||amount<25)throw Error();
 document.getElementById('amount').textContent=amount.toLocaleString(fr?'fr':'en')+' XAF';
 if(state==='SUCCESSFUL'){
 title.textContent=fr?'Merci pour votre don !':'Thank you for your gift!';
 hint.textContent=fr?'Paiement confirmé.':'Payment confirmed.';stop=true;
 }else if(state==='FAILED'){
 title.textContent=fr?'Paiement échoué':'Payment failed';
 hint.textContent=fr?'Revenez à votre don pour réessayer.':'Return to your gift to try again.';stop=true;
 }else{
 title.textContent=fr?'En attente de confirmation':'Waiting for confirmation';
 hint.textContent=fr?'Ne payez pas à nouveau. Si nécessaire, contactez JoyFund.':'Do not pay again. Contact JoyFund if you need help.';
 }
 }catch{
 title.textContent=fr?'Paiement non confirmé':'Payment unconfirmed';
 hint.textContent=fr?'Contactez JoyFund avant de réessayer.':'Contact JoyFund before paying again.';
 }
 button.hidden=stop;button.disabled=false;
 if(!stop&&++checks<15){timer=setTimeout(verify,delay);delay=Math.min(60000,delay*2)}
}
button.onclick=verify;verify();
</script></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}
