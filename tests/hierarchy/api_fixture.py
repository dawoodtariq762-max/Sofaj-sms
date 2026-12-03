import requests as r,sqlite3,os
# Fixture only: never target a running production instance.
assert os.environ.get('SOFAJ_FIXTURE')=='1'
u='http://localhost:'+os.environ['PORT']+'/api';db=sqlite3.connect(os.environ['DB_FILE']);assert db.execute('select count(*) from users').fetchone()==(2,)
def api(path,t=None,body=None,method=None,status=200):
 x=r.request(method or ('POST' if body is not None else 'GET'),u+path,json=body,headers={'Authorization':'Bearer '+(t or '')});assert x.status_code==status,(path,x.status_code,x.text[:210]);return x.json() if status==200 else None
def login(n,p='abcdefgh'):return api('/login',body=dict(username=n,password=p))['token']
a=login('vibepk','vibepk123'); ag=api('/users',a,dict(role='agent',username='agent1',password='abcdefgh'))['id'];g=login('agent1'); cid=api('/users',g,dict(role='client',username='client1',password='abcdefgh'))['id'];c=login('client1'); bg=api('/users',a,dict(role='agent',username='agent2',password='abcdefgh'))['id'];api('/users',a,dict(role='manager',username='no',password='none'),status=403);api('/users',g,dict(role='client',username='no',password='none',parent_id=bg),status=403);print('PASS creation, login, invalid owner/role')
for t,peer in [(a,ag),(g,1),(c,ag)]:assert peer in [j['user_id'] for j in api('/chatapp/participants',t)['participants']]
for sender,receiver,target in [(a,g,ag),(c,g,ag)]:
 conv=api('/chatapp/conversations/open',sender,{'user_id':target})['conversation']['id'];p='/chatapp/conversations/'+str(conv)+'/messages';mid=api(p,sender,{'body':'hello'})['message']['id'];assert api(p,receiver)['messages'];d='/chatapp/messages/'+str(mid);api(d+'?scope=everyone',receiver,method='DELETE',status=403);api(d+'?scope=me',receiver,method='DELETE');assert not api(p,receiver)['messages'] and api(p,sender)['messages'];api(d+'?scope=everyone',sender,method='DELETE');assert not api(p,sender)['messages'];
api('/chatapp/conversations/open',c,{'user_id':bg},status=403);api('/chatapp/conversations/'+str(conv)+'/messages',a,status=403);print('PASS chat pairs, outsider denied, both delete scopes')
for id in [41,42]:db.execute('insert into ranges(id,name)values(?,?)',(id,'range'+str(id)));db.execute("insert into sms_records(cli,range_id,agent_id,number,message,otp_code,received_at)values('Acme',?,?, '123456789','private','123456',?)",(id,ag if id==41 else bg,'2026-11-'+('01' if id==41 else '02')+' 11:00:00'))
db.commit()
for t in [a,g,c]:
 j=api('/cli-search/latest?cli=acme',t)['result'];assert set(j)=={'cli','range_name','received_at','time_since'} and j['range_name']=='range42';assert api('/cli-search/latest?cli=ac',t)['result']==None
print('PASS 3-role CLI global latest, exact, privacy')
for t in [a,g,c]:
 for path in ['/dashboard','/dashboard/daily','/earnings-summary']:api(path,t)
print('PASS three-role dashboard, chart, earnings API smoke')
db.execute("insert into numbers(id,number,range_id)values(777,'442222222222',41)");db.commit();
for t,target,rate in [(a,ag,'0.1'),(g,cid,'0.05')]:
 print(api('/numbers/allocate',t,dict(ids=[777],target_id=target,rate=rate))); 
assert db.execute('select agent_id,client_id,agent_rate,client_rate from numbers where id=777').fetchone()==(ag,cid,'0.1','0.05');print('PASS allocation and rate persistence')
