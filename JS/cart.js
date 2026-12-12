const Cart = {
  get(){ try{return JSON.parse(localStorage.getItem("cart"))||[]}catch(e){return []} },
  save(c){ localStorage.setItem("cart",JSON.stringify(c)); Cart.updateBadge(); },
  add(id){ const c=Cart.get(), i=c.find(x=>x.id===id); i?i.qty++:c.push({id,qty:1}); Cart.save(c); },
  change(id,d){ let c=Cart.get(); const i=c.find(x=>x.id===id); if(i)i.qty+=d; c=c.filter(x=>x.qty>0); Cart.save(c); },
  remove(id){ Cart.save(Cart.get().filter(x=>x.id!==id)); },
  count(){ return Cart.get().reduce((s,x)=>s+x.qty,0); },
  total(){ return Cart.get().reduce((s,x)=>{const p=PRODUCTS.find(p=>p.id===x.id);return s+(p?p.price*x.qty:0)},0); },
  updateBadge(){ const b=document.getElementById("cart-count"); if(b)b.textContent=Cart.count(); }
};