const Auth={
  users(){try{return JSON.parse(localStorage.getItem("users"))||[]}catch(e){return []}},
  current(){try{return JSON.parse(localStorage.getItem("currentUser"))}catch(e){return null}},
  register(name,email,password){const u=Auth.users();if(u.some(x=>x.email===email))return "Email already registered";u.push({name,email,password});localStorage.setItem("users",JSON.stringify(u));return null},
  login(email,password){let u=Auth.users().find(x=>x.email===email&&x.password===password);
    if(!u&&email==="admin@store.com"&&password==="admin123")u={name:"Admin",email,admin:true};
    if(!u)return false;localStorage.setItem("currentUser",JSON.stringify({name:u.name,email:u.email,admin:!!u.admin}));return true},
  logout(){localStorage.removeItem("currentUser")},
  guard(){if(!Auth.current())location.href="login.html"},
  guardAdmin(){const u=Auth.current();if(!u||!u.admin)location.href="../Pages/login.html"}
};