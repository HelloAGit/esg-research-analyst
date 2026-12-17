from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    page=b.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto('http://localhost:8765')
    assert page.locator('article').count()==6
    page.click('#create')
    page.fill('[name=company]','Example <PLC>')
    page.fill('[name=period]','2025')
    page.click('#submit')
    page.click('[data-edit="0"]')
    for name,value in [('source','Filing p. 2'),('url','https://example.org'),('quote','Reported emissions')]:
        page.fill('[name='+name+']',value)
    page.click('#submit')
    page.reload()
    assert page.inner_text('blockquote')=='Reported emissions'
    page.get_by_text('Missing',exact=True).click()
    assert page.locator('article').count()==5
    page.set_viewport_size({'width':375,'height':810})
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert len(page.pdf())>1000
    assert not errors,errors
    b.close()
    print('Browser checks passed')
