import hashlib
import hmac
import json
import unittest
from unittest.mock import patch
from io import BytesIO

import imcm_profiles as profiles

class ProfileTests(unittest.TestCase):
    def profile(self,club,loan='',heading='Nadir Çi̇ftçi'):
        fields={'Club':club,'On Loan At':loan,'Nation':'<a href="?countryId=TUR">Turkey</a>',
                'Age':'24 (April 12, 2002)','Rating':'88','Position':'GK','Squad Number':'23'}
        doc='<h1>'+heading+'</h1>'+''.join('<p><span>'+k+':</span>'+v+'</p>' for k,v in fields.items())
        return profiles.parse(doc,[45395,'Nadir','ÇİFTÇİ',''])

    def test_retirement_precedes_loan(self):
        for label in ('Retired','RETIRED'):
            p=self.profile(label,'<a href="?clubid=1">old loan</a>')
            self.assertEqual(p['status'],'RETIRED')
            self.assertFalse({'club_id','parent_club_id','shirt_number'}.intersection(p))
            self.assertEqual(p['rating'],88)
        sparse=profiles.parse('<h1>Test Player</h1><p><span>Club:</span> Retired</p>',[1,'Test','Player',''])
        self.assertEqual(sparse,dict(soccerwiki_player_id=1,forename='Test',surname='Player',status='RETIRED'))

    def test_active_free_and_unconfirmed(self):
        a,b=['<a href="?clubid=%d">test</a>'%x for x in (1,2)]
        self.assertEqual(self.profile(a)['status'],'ACTIVE')
        p=self.profile(a,b)
        self.assertEqual((p['club_id'],p['parent_club_id']),(2,1))
        self.assertEqual(self.profile('Free Agent')['status'],'FREE_AGENT')
        for args in [('',b),('unknown',''),('Retired','','Other Name')]:
            with self.assertRaises(ValueError): self.profile(*args)

    @patch.dict('os.environ',{'IMCM_IMPORT_KEY':'x'*64})
    @patch('urllib.request.build_opener')
    def test_signed_batch(self,opener):
        rows=[dict(self.profile('Retired'),soccerwiki_player_id=i) for i in range(1,1002)]
        found=[]
        def accept(req,timeout):
            packet=json.loads(req.data)
            self.assertEqual(packet['signature'],hmac.new(b'x'*64,packet['payload'].encode(),hashlib.sha256).hexdigest())
            body=json.loads(packet['payload'])['body']
            self.assertEqual(body['action'],'players')
            self.assertTrue(body['dry_run'])
            self.assertLessEqual(len(body['rows']),1000)
            found.extend(body['rows'])
            stats=dict(added=len(body['rows']),updated=0,unchanged=0)
            return BytesIO(json.dumps(dict(ok=True,storage='SQLite',players=stats,rollback=True)).encode())
        opener.return_value.open.side_effect=accept
        profiles.submit(rows,True)
        self.assertEqual(rows,found)

if __name__=='__main__': unittest.main()
