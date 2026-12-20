import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/instrument-serif/latin-400.css";
import * as stylex from "@stylexjs/stylex";
import { ArrowUpRight, Check, Moon, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { products, orders } from "../db/schema";

type Store = {
  products: (typeof products.$inferSelect)[];
  orders: (Pick<typeof orders.$inferSelect, "id" | "trackingId" | "productId" | "quantity" | "totalCents"> & { canceledAt: string | null })[];
};

const dollars = (cents: number) => "$" + (cents / 100).toFixed(2);

async function load(): Promise<Store> {
  const response = await fetch("/api/store");
  if (!response.ok) throw new Error("Could not load the store.");
  return response.json();
}

function Storefront() {
  const [store, setStore] = useState<Store>();
  const [selection, setSelection] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [coupon, setCoupon] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    load().then(setStore).catch(() => setNotice("Could not load the store. Check the database and refresh."));
  }, []);

  async function submit(path: string, message: string) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, coupon, quantity }),
      });
      if (!response.ok) {
        setNotice((await response.json()).error);
        return;
      }
      setStore(await load());
      setNotice(message);
      setCoupon("");
    } catch {
      setNotice("Refresh to check your latest orders.");
    } finally {
      setBusy(false);
    }
  }

  if (!store) return <p role="status">{notice || "Loading BatMart…"}</p>;
  if (!store.products.length) return <p>Run npm run db:seed to stock the shop.</p>;
  const product = store.products.find(item => item.id === selection) ?? store.products[0];
  const discount = coupon.trim().toUpperCase() === "NIGHT20";
  const subtotal = product.priceCents * quantity;
  const total = discount ? Math.round(subtotal * 0.8) : subtotal;

  return (
    <main {...stylex.props(s.page)}>
      <header {...stylex.props(s.row, s.header)}>
        <strong {...stylex.props(s.brand)}><Moon fill="currentColor" size={25} />BatMart</strong>
        <a {...stylex.props(s.link)} href="https://github.com/sqlbat/batmart">View on GitHub <ArrowUpRight size={16} /></a>
      </header>
      <div {...stylex.props(s.layout)}>
        <section>
          <h1 {...stylex.props(s.title)}>Coffee essentials</h1>
          <div {...stylex.props(s.grid)}>
            {store.products.map(item => (
              <button key={item.id} type="button" disabled={busy} aria-pressed={product.id === item.id}
                {...stylex.props(s.card)} onClick={() => { setSelection(item.id); setNotice(""); }}>
                <img {...stylex.props(s.photo)} src={`/${item.id}.webp`} alt="" />
                {product.id === item.id && <span {...stylex.props(s.check)}><Check size={18} /></span>}
                <span {...stylex.props(s.row, s.name)}>{item.name}<span>{dollars(item.priceCents)}</span></span>
                <span {...stylex.props(s.detail)}>{item.detail}</span>
              </button>
            ))}
          </div>
        </section>
        <aside>
          <form {...stylex.props(s.panel)} onSubmit={event => {
            event.preventDefault();
            void submit("/api/orders", "Order placed.");
          }}>
            <h2 {...stylex.props(s.heading)}><ShoppingBag size={21} />Checkout</h2>
            <div {...stylex.props(s.row)}>{product.name}<span>{dollars(product.priceCents)}</span></div>
            <label htmlFor="quantity">Quantity</label>
            <select id="quantity" {...stylex.props(s.input)} disabled={busy} value={quantity}
              onChange={event => { setQuantity(Number(event.target.value)); setNotice(""); }}>
              {Array.from({ length: 10 }, (_, i) => <option key={i}>{i + 1}</option>)}
            </select>
            <label htmlFor="coupon">Coupon code</label>
            <input id="coupon" {...stylex.props(s.input)} disabled={busy} value={coupon}
              onChange={event => { setCoupon(event.target.value); setNotice(""); }} />
            <span {...stylex.props(s.detail)}>Use NIGHT20 for 20% off.</span>
            <button disabled={busy} {...stylex.props(s.buy)}>Place order · {dollars(total)}</button>
            <span {...stylex.props(s.detail)}>Demo checkout. No payment required.</span>
            {notice && <span role="status">{notice}</span>}
          </form>
          {store.orders.length > 0 && <section {...stylex.props(s.history)}>
            <h2 {...stylex.props(s.heading)}>Recent orders</h2>
            {store.orders.map(order => (
              <div key={order.id} {...stylex.props(s.row, s.order)}>
                <span>{order.quantity} × {store.products.find(item => item.id === order.productId)?.name} · {dollars(order.totalCents)}</span>
                {order.canceledAt ? <span {...stylex.props(s.detail)}>Canceled</span> :
                  <button type="button" disabled={busy} {...stylex.props(s.link)}
                    onClick={() => submit(`/api/orders/${order.id}/cancel`, "Order canceled.")}>Cancel</button>}
                {order.trackingId && (
                  <span {...stylex.props(s.detail, s.tracking)}>Tracking ID <code>{order.trackingId}</code></span>
                )}
              </div>
            ))}
          </section>}
        </aside>
      </div>
    </main>
  );
}

const s = stylex.create({
  page: { maxWidth: 1140, marginInline: "auto", padding: "0 5vw 64px" },
  row: { display: "flex", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  header: { paddingBlock: 22, borderBottom: "1px solid #dcd6cc" },
  brand: { display: "flex", alignItems: "center", gap: 7, fontSize: 26, letterSpacing: "-1px" },
  link: { display: "inline-flex", alignItems: "center", font: "inherit", fontSize: 14, background: "none", border: 0,
    color: "#913b20", cursor: "pointer", textDecorationLine: "underline", textUnderlineOffset: 3, padding: 0 },
  layout: { display: "grid", gap: "5vw", paddingTop: 40,
    gridTemplateColumns: { default: "minmax(0,1fr) minmax(310px, 32%)", "@media (max-width: 850px)": "1fr" } },
  title: { fontFamily: "Instrument Serif, serif", fontWeight: 400, fontSize: "clamp(42px, 5vw, 70px)", lineHeight: 1, margin: "0 0 28px" },
  grid: { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "26px 18px" },
  card: { font: "inherit", position: "relative", background: "none", border: 0, padding: 0,
    textAlign: "left", color: { default: "inherit", ":hover": "#913b20" }, cursor: "pointer" },
  photo: { display: "block", width: "100%", borderRadius: 12, aspectRatio: "1.18", objectFit: "cover" },
  check: { position: "absolute", top: 10, right: 10, display: "flex", padding: 6, backgroundColor: "#29221d", color: "white", borderRadius: "50%" },
  name: { fontWeight: 600, marginBlock: "12px 4px" },
  detail: { fontSize: 14, color: "#6a6058" },
  panel: { display: "grid", gap: 14, padding: 24, backgroundColor: "white", borderRadius: 16, border: "1px solid #e3ddd4" },
  heading: { fontSize: 21, letterSpacing: "-0.6px", margin: "0 0 10px", display: "flex", alignItems: "center", gap: 9 },
  input: { font: "inherit", padding: 12, minWidth: 0, borderRadius: 8, border: "1px solid #bbb1a8" },
  buy: { font: "inherit", padding: 14, border: 0, borderRadius: 8, color: "white", cursor: "pointer",
    backgroundColor: { default: "#a53c18", ":hover": "#813111", ":disabled": "#77665a" } },
  history: { marginTop: 30 },
  tracking: { width: "100%", overflowWrap: "anywhere", userSelect: "all" },
  order: { borderBottom: "1px solid #dcd6cc", paddingBlock: 14, fontSize: 14 },
});

createRoot(document.getElementById("root")!).render(<Storefront />);
