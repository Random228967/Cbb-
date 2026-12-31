import re,unicodedata
def nm(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower().replace("'",'').replace('st.','state' ) ; return re.sub(r'[^a-z0-9 ]',' ',s)
