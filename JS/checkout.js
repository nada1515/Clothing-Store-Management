const Checkout={
  init(){
    Auth.guard();
    const c=Cart.get();if(!c.length){location.href="cart.html";return}
    document.getElementById("sum").innerHTML=c.map(i=>{const p=PRODUCTS.find(p=>p.id===i.id);return `<div>${p.name} × ${i.qty} — $${(p.price*i.qty).toFixed(2)}</div>`}).join("")+`<h3>Total: $${Cart.total().toFixed(2)}</h3>`;
    document.getElementById("f").addEventListener("submit",e=>{e.preventDefault();const f=e.target,u=Auth.current();
      const o=Orders.create({email:u.email,name:f.name.value,address:f.address.value+", "+f.city.value,phone:f.phone.value,payment:f.payment.value,
        items:c.map(i=>{const p=PRODUCTS.find(p=>p.id===i.id);return{name:p.name,price:p.price,qty:i.qty}}),total:Cart.total()});
      Cart.save([]);location.href="order-confirmation.html?id="+o.id});
  }
};