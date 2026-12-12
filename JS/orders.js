const Orders={
  STATUSES:["Processing","Shipped","Out for delivery","Delivered"],
  all(){try{return JSON.parse(localStorage.getItem("orders"))||[]}catch(e){return []}},
  save(o){localStorage.setItem("orders",JSON.stringify(o))},
  create(d){const o={id:"ORD"+Date.now().toString().slice(-6),date:new Date().toLocaleDateString(),status:"Processing",...d};const a=Orders.all();a.push(o);Orders.save(a);return o},
  mine(){const u=Auth.current();return Orders.all().filter(o=>u&&o.email===u.email)},
  get(id){return Orders.all().find(o=>o.id===id)},
  setStatus(id,s){const a=Orders.all();const o=a.find(x=>x.id===id);if(o){o.status=s;Orders.save(a)}}
};