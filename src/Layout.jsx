import { useContent, SplitWords } from "./cms/ContentContext.jsx";
import { Link, useLocation } from 'react-router-dom';
const LINKS = [
  ['/', 'layout.nav.home'],
  ['/services', 'layout.nav.services'],
  ['/work', 'layout.nav.work'],
  ['/about', 'layout.nav.about'],
  ['/blog', 'layout.nav.blog'],
  ['/contact', 'layout.nav.contact'],
];

function SiteLinks({ mobile }) {
  const { pathname } = useLocation();
  const { c } = useContent();
  return LINKS.map(([to, key]) => (
    <Link key={to} to={to} className={!mobile && pathname === to ? 'active' : undefined}>{c(key)}</Link>
  ));
}

export default function Layout({
  children
}) {
  const {
    c,
    fill
  } = useContent();
  return <>
      <div className="nav-wrap"><nav className="nav"><Link to="/" className="nav-logo"><img src={c("site.logoLight")} alt={c("layout.001")} className="logo-nav-white" /><img src={c("site.logoDark")} alt={c("layout.002")} className="logo-nav-dark" />{c("layout.003")}</Link><div className="nav-links"><SiteLinks /></div><div className="nav-right"><a target="_blank" rel="noopener" className="wa-btn" aria-label="Chat on WhatsApp" href={fill("{{whatsapp}}")}><svg viewBox="0 0 32 32" fill="currentColor"><path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.634.86 5.07 2.312 7.04L4.8 28l6.126-1.605A11.94 11.94 0 0016.001 27C22.63 27 28 21.63 28 15S22.63 3 16.001 3zm0 21.818a9.77 9.77 0 01-4.98-1.364l-.357-.212-3.635.953.97-3.545-.232-.364A9.78 9.78 0 015.182 15c0-5.973 4.845-10.818 10.819-10.818S26.818 9.027 26.818 15 21.973 24.818 16.001 24.818zm5.383-7.35c-.294-.147-1.74-.858-2.01-.956-.27-.098-.467-.147-.664.147-.196.294-.762.955-.934 1.152-.172.196-.343.221-.637.074-.294-.147-1.24-.457-2.362-1.457-.873-.779-1.462-1.741-1.634-2.035-.172-.294-.018-.453.129-.6.133-.132.294-.343.441-.515.147-.172.196-.294.294-.49.098-.196.049-.368-.024-.515-.074-.147-.664-1.6-.91-2.192-.24-.577-.485-.5-.664-.51l-.567-.01c-.196 0-.515.074-.784.368-.27.294-1.03 1.006-1.03 2.454s1.055 2.846 1.202 3.043c.147.196 2.077 3.17 5.032 4.444.703.304 1.252.485 1.68.62.706.224 1.348.192 1.856.117.566-.085 1.74-.712 1.985-1.4.245-.688.245-1.278.172-1.4-.073-.123-.269-.196-.563-.343z"></path></svg></a>{" "}<Link to="/contact" className="nav-cta" aria-label="Get in touch">{c("layout.004")}</Link></div><button className="nav-burger" aria-label="Menu">{c("layout.005")}</button></nav></div>
      <div className="mobile-menu"><SiteLinks mobile /></div>
      {children}
      <footer><div className="container"><div className="foot-top"><div className="foot-brand"><Link to="/" className="nav-logo" style={{
              "color": "var(--ink)"
            }}><img src={c("site.logoDark")} alt={c("layout.006")} className="logo-foot-dark" /><img src={c("site.logoLight")} alt={c("layout.007")} className="logo-foot-white" />{c("layout.008")}</Link><p>{c("layout.009")}</p><div style={{
              "marginTop": "16px",
              "display": "flex",
              "flexDirection": "column",
              "gap": "9px"
            }}><a style={{
                "fontSize": "13.5px",
                "color": "var(--ink-soft)",
                "display": "flex",
                "alignItems": "center",
                "gap": "8px",
                "transition": "color .2s",
                "textDecoration": "none"
              }} onMouseOver={e => {
                (function () {
                  this.style.color = 'var(--green)';
                }).call(e.currentTarget);
              }} onMouseOut={e => {
                (function () {
                  this.style.color = '';
                }).call(e.currentTarget);
              }} href={fill("tel:{{phone1Tel}}")}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13.1a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 2.22h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.16 6.16l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>{fill("{{phone1}}")}</a>{" "}<a style={{
                "fontSize": "13.5px",
                "color": "var(--ink-soft)",
                "display": "flex",
                "alignItems": "center",
                "gap": "8px",
                "transition": "color .2s",
                "textDecoration": "none"
              }} onMouseOver={e => {
                (function () {
                  this.style.color = 'var(--green)';
                }).call(e.currentTarget);
              }} onMouseOut={e => {
                (function () {
                  this.style.color = '';
                }).call(e.currentTarget);
              }} href={fill("tel:{{phone2Tel}}")}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13.1a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 2.22h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.16 6.16l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>{fill("{{phone2}}")}</a>{" "}<a style={{
                "fontSize": "13.5px",
                "color": "var(--ink-soft)",
                "display": "flex",
                "alignItems": "center",
                "gap": "8px",
                "transition": "color .2s",
                "textDecoration": "none"
              }} onMouseOver={e => {
                (function () {
                  this.style.color = 'var(--green)';
                }).call(e.currentTarget);
              }} onMouseOut={e => {
                (function () {
                  this.style.color = '';
                }).call(e.currentTarget);
              }} href={fill("mailto:{{email}}")}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>{c("layout.010")}</a></div></div><div className="foot-cols"><div className="foot-col"><h5>{c("layout.011")}</h5><Link to="/">{c("layout.012")}</Link>{" "}<Link to="/services">{c("layout.013")}</Link>{" "}<Link to="/work">{c("layout.014")}</Link>{" "}<Link to="/about">{c("layout.015")}</Link>{" "}<Link to="/blog">{c("layout.016")}</Link>{" "}<Link to="/contact">{c("layout.017")}</Link></div><div className="foot-col"><h5>{c("layout.018")}</h5><Link to="/services">{c("layout.019")}</Link>{" "}<Link to="/services">{c("layout.020")}</Link>{" "}<Link to="/services">{c("layout.021")}</Link>{" "}<Link to="/services">{c("layout.022")}</Link>{" "}<Link to="/services">{c("layout.023")}</Link>{" "}<Link to="/services">{c("layout.024")}</Link>{" "}<Link to="/services">{c("layout.025")}</Link></div></div></div><div className="foot-bottom"><div className="foot-left"><span>{c("layout.026")}</span><div className="foot-credit" data-cms-lock="true">Created and designed by <strong>Priyanshu Shukla</strong> · <a href="tel:+916265915578">6265915578</a></div></div><div className="socials"><a target="_blank" rel="noopener" aria-label="Instagram" href={fill("{{instagram}}")}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.2" cy="6.8" r="1"></circle></svg></a>{" "}<a target="_blank" rel="noopener" aria-label="Facebook" href={fill("{{facebook}}")}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg></a>{" "}<a target="_blank" rel="noopener" aria-label="WhatsApp" style={{
              "color": "#25D366"
            }} href={fill("{{whatsapp}}")}><svg width="16" height="16" viewBox="0 0 32 32" fill="currentColor"><path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.634.86 5.07 2.312 7.04L4.8 28l6.126-1.605A11.94 11.94 0 0016.001 27C22.63 27 28 21.63 28 15S22.63 3 16.001 3zm0 21.818a9.77 9.77 0 01-4.98-1.364l-.357-.212-3.635.953.97-3.545-.232-.364A9.78 9.78 0 015.182 15c0-5.973 4.845-10.818 10.819-10.818S26.818 9.027 26.818 15 21.973 24.818 16.001 24.818zm5.383-7.35c-.294-.147-1.74-.858-2.01-.956-.27-.098-.467-.147-.664.147-.196.294-.762.955-.934 1.152-.172.196-.343.221-.637.074-.294-.147-1.24-.457-2.362-1.457-.873-.779-1.462-1.741-1.634-2.035-.172-.294-.018-.453.129-.6.133-.132.294-.343.441-.515.147-.172.196-.294.294-.49.098-.196.049-.368-.024-.515-.074-.147-.664-1.6-.91-2.192-.24-.577-.485-.5-.664-.51l-.567-.01c-.196 0-.515.074-.784.368-.27.294-1.03 1.006-1.03 2.454s1.055 2.846 1.202 3.043c.147.196 2.077 3.17 5.032 4.444.703.304 1.252.485 1.68.62.706.224 1.348.192 1.856.117.566-.085 1.74-.712 1.985-1.4.245-.688.245-1.278.172-1.4-.073-.123-.269-.196-.563-.343z"></path></svg></a></div></div></div></footer>
    </>;
}
