const CompleteLook={
  render(p,el){const seen=new Set([p.category]),picks=[];
    PRODUCTS.forEach(x=>{if(!seen.has(x.category)&&picks.length<3){seen.add(x.category);picks.push(x)}});
    el.innerHTML=picks.map(productCard).join("")}
};