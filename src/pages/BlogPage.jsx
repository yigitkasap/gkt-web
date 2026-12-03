import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { fetchBlog } from "../api";
import { Helmet } from "react-helmet-async";
import { Newspaper } from "lucide-react";
import { BLOG_POSTS } from "../fallbackData";
import { BlogIllustration } from "../illustrations";
import { PageHeader, SectionTitle } from "../ortak";

export default function BlogPage() {
  const [blogPosts, setBlogPosts] = useState(null);

  useEffect(() => {
    fetchBlog().then(d => Array.isArray(d) && d.length > 0 && setBlogPosts(d)).catch(() => {});
  }, []);

  const posts = blogPosts || BLOG_POSTS;
  const featured = posts.find(p => p.is_featured || p.featured);
  const rest = posts.filter(p => p !== featured);

  return (
    <>
      <Helmet>
        <title>Blog & Duyurular | Akdeniz GKT</title>
        <meta name="description" content="GKT'den kariyer rehberleri, etkinlik haberleri, duyurular ve girişimcilik dünyasından yazılar." />
        <link rel="canonical" href="https://akdenizgkt.com/blog" />
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Anasayfa","item":"https://akdenizgkt.com/"},{"@type":"ListItem","position":2,"name":"Blog","item":"https://akdenizgkt.com/blog"}]})}</script>
      </Helmet>
      {/* Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/ */}
      <PageHeader icon={Newspaper} badge="Blog" title="Haberler & Duyurular" desc="Topluluğumuzdan son gelişmeler, etkinlik haberleri ve duyurular." />

      <section className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          {/* Featured Post */}
          {featured && (
            <Link to={'/blog/' + (featured.slug || featured.title?.toLowerCase().replace(/\s+/g, '-'))} className="block rounded-2xl border border-gray-100 overflow-hidden mb-12 anim-fade hover:border-red-200 hover:shadow-xl transition-all no-underline">
              <div className="grid md:grid-cols-2">
                <div className="aspect-[16/10] md:aspect-auto bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center min-h-[240px] overflow-hidden">
                  {featured.cover_image ? (
                    <img src={featured.cover_image} alt={featured.title} loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <Newspaper className="w-12 h-12 text-red-200" />
                  )}
                </div>
                <div className="p-8 flex flex-col justify-center">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="px-2.5 py-0.5 bg-red-100 text-red-600 rounded-full text-[10px] font-display font-bold">{featured.cat || featured.category}</span>
                    <span className="text-xs text-slate-400">{featured.date}</span>
                  </div>
                  <h2 className="text-xl font-display font-bold text-slate-900 leading-snug">{featured.title}</h2>
                  <p className="text-sm text-slate-500 mt-3 leading-relaxed">{featured.excerpt}</p>
                </div>
              </div>
            </Link>
          )}

          {/* All Posts Grid */}
          <SectionTitle badge="Son Yazılar" title="Tüm Yazılar" align="left" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {rest.map((p, i) => (
              <Link key={p.id || p.slug || i} to={'/blog/' + (p.slug || p.title?.toLowerCase().replace(/\s+/g, '-'))} className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:border-red-200 hover:shadow-xl hover:shadow-red-500/5 transition-all anim-fade no-underline flex flex-col" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="aspect-[16/10] overflow-hidden">
                  {p.cover_image ? (
                    <img src={p.cover_image} alt={p.title} loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <BlogIllustration category={p.cat || p.category} slug={p.slug} />
                  )}
                </div>
                <div className="p-5 flex flex-col flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-2 py-0.5 bg-red-100 text-red-600 rounded-full text-[10px] font-display font-bold">{p.cat || p.category}</span>
                    <span className="text-[10px] text-slate-400">{p.date}</span>
                  </div>
                  <h3 className="font-display font-bold text-slate-900 text-sm leading-snug">{p.title}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 flex-1">{p.excerpt}</p>
                  <span className="text-xs font-display font-semibold text-red-500 mt-3 inline-block">Devamını Oku →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE: İLETİŞİM
   ══════════════════════════════════════════════════════════════ */
