import { useContent } from "../cms/ContentContext.jsx";

// The concept websites. Shown on the Home and Work pages and edited once in the CMS (Work > Web design showcase).
export default function WebCards() {
  const { c } = useContent();
  return (
        <div className="web-grid">
          <article className="web-card reveal in">
            <a className="web-shot" href={c("work.web.s1.link")} target="_blank" rel="noopener" aria-label={c("work.web.s1.title")}>
              <span className="web-chrome" aria-hidden="true"><i></i><i></i><i></i></span>
              <img src={c("work.web.s1.image")} alt={c("work.web.s1.title")} loading="lazy" width="1440" height="900" />
            </a>
            <div className="web-body">
              <span className="web-kind">{c("work.web.s1.kind")}</span>
              <h3>{c("work.web.s1.title")}</h3>
              <p>{c("work.web.s1.desc")}</p>
              <p className="web-tags">{c("work.web.s1.tags")}</p>
              <a className="web-link" href={c("work.web.s1.link")} target="_blank" rel="noopener">{c("work.web.cta")} <span aria-hidden="true">&#8599;</span></a>
            </div>
          </article>
          <article className="web-card reveal in">
            <a className="web-shot" href={c("work.web.s2.link")} target="_blank" rel="noopener" aria-label={c("work.web.s2.title")}>
              <span className="web-chrome" aria-hidden="true"><i></i><i></i><i></i></span>
              <img src={c("work.web.s2.image")} alt={c("work.web.s2.title")} loading="lazy" width="1440" height="900" />
            </a>
            <div className="web-body">
              <span className="web-kind">{c("work.web.s2.kind")}</span>
              <h3>{c("work.web.s2.title")}</h3>
              <p>{c("work.web.s2.desc")}</p>
              <p className="web-tags">{c("work.web.s2.tags")}</p>
              <a className="web-link" href={c("work.web.s2.link")} target="_blank" rel="noopener">{c("work.web.cta")} <span aria-hidden="true">&#8599;</span></a>
            </div>
          </article>
          <article className="web-card reveal in">
            <a className="web-shot" href={c("work.web.s3.link")} target="_blank" rel="noopener" aria-label={c("work.web.s3.title")}>
              <span className="web-chrome" aria-hidden="true"><i></i><i></i><i></i></span>
              <img src={c("work.web.s3.image")} alt={c("work.web.s3.title")} loading="lazy" width="1440" height="900" />
            </a>
            <div className="web-body">
              <span className="web-kind">{c("work.web.s3.kind")}</span>
              <h3>{c("work.web.s3.title")}</h3>
              <p>{c("work.web.s3.desc")}</p>
              <p className="web-tags">{c("work.web.s3.tags")}</p>
              <a className="web-link" href={c("work.web.s3.link")} target="_blank" rel="noopener">{c("work.web.cta")} <span aria-hidden="true">&#8599;</span></a>
            </div>
          </article>
          <article className="web-card reveal in">
            <a className="web-shot" href={c("work.web.s4.link")} target="_blank" rel="noopener" aria-label={c("work.web.s4.title")}>
              <span className="web-chrome" aria-hidden="true"><i></i><i></i><i></i></span>
              <img src={c("work.web.s4.image")} alt={c("work.web.s4.title")} loading="lazy" width="1440" height="900" />
            </a>
            <div className="web-body">
              <span className="web-kind">{c("work.web.s4.kind")}</span>
              <h3>{c("work.web.s4.title")}</h3>
              <p>{c("work.web.s4.desc")}</p>
              <p className="web-tags">{c("work.web.s4.tags")}</p>
              <a className="web-link" href={c("work.web.s4.link")} target="_blank" rel="noopener">{c("work.web.cta")} <span aria-hidden="true">&#8599;</span></a>
            </div>
          </article>
        </div>
  );
}
