import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';

const API = 'http://127.0.0.1:8000';

const CATEGORY_COLORS = {
  'Electronics': '#4f7df9',
  'Phones & Accessories': '#38bdf8',
  'Gaming': '#a78bfa',
  'Computers & Accessories': '#f59e0b',
  'Wearables': '#22c55e',
  'Cameras': '#f43f5e',
  'Tablets': '#ec4899',
  'Headphones & Audio': '#14b8a6',
};

export default function App() {
  const [trends, setTrends] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', text: 'Hi! I am your SentimentIQ assistant. Ask me about any product category sentiment, opportunities, or trends from our real Amazon data.' }
  ]);
  const [chatMsg, setChatMsg] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [predictText, setPredictText] = useState('');
  const [predictResult, setPredictResult] = useState(null);
  const [predictError, setPredictError] = useState('');
  const [predictLoading, setPredictLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState({});

  useEffect(() => {
    axios.get(`${API}/categories`).then(r => setCategories(r.data.categories));
    axios.get(`${API}/opportunities`).then(r => setOpportunities(r.data.opportunities));
    axios.get(`${API}/alerts`).then(r => setAlerts(r.data.alerts));
    axios.get(`${API}/stats`).then(r => setStats(r.data));
  }, []);

  useEffect(() => {
    axios.get(`${API}/trends?category=${selectedCategory}&days=30`)
      .then(r => setTrends(r.data.trends));
  }, [selectedCategory]);

  const validatePredictInput = (text) => {
    if (!text || text.trim().length === 0) return 'Please enter a product review.';
    if (text.trim().length < 10) return 'Please enter at least 10 characters.';
    if (text.trim().length > 500) return 'Please keep your review under 500 characters.';
    if (/^\d+$/.test(text.trim())) return 'Please enter a text review, not just numbers.';
    if (/^(cd|ls|npm|pip|python|import|select|drop)\s/i.test(text.trim())) return 'Please enter a product review, not a command.';
    if (text.trim().split(/\s+/).length < 2) return 'Please enter at least two words.';
    return null;
  };

  const handlePredict = async () => {
    setPredictError(''); setPredictResult(null);
    const error = validatePredictInput(predictText);
    if (error) { setPredictError(error); return; }
    setPredictLoading(true);
    try {
      const r = await axios.post(`${API}/predict`, { text: predictText });
      setPredictResult(r.data);
    } catch (e) { setPredictError('Something went wrong. Please try again.'); }
    setPredictLoading(false);
  };

  const handleChat = async () => {
    if (!chatMsg.trim() || chatMsg.trim().length < 3) return;
    const userMsg = chatMsg.trim();
    setChatMsg('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setChatLoading(true);
    try {
      const r = await axios.post(`${API}/chat`, { message: userMsg });
      setChatMessages(prev => [...prev, { role: 'assistant', text: r.data.reply }]);
    } catch (e) {
      setChatMessages(prev => [...prev, { role: 'assistant', text: 'Sorry, something went wrong. Please try again.' }]);
    }
    setChatLoading(false);
  };

  const quickQuestions = [
    'Which category has the best sentiment?',
    'What should I stock this month?',
    'Which products are struggling?',
    'Compare Gaming vs Tablets sentiment',
    'What is the worst performing category?',
  ];

  const tabs = ['dashboard', 'predict', 'chat'];
  const tabIcons = { dashboard: '▦', predict: '◎', chat: '◈' };
  const tabLabels = { dashboard: 'Dashboard', predict: 'Analyse', chat: 'Ask AI' };

  return (
    <div style={{ fontFamily: "'Segoe UI', system-ui, sans-serif", background: '#060810', minHeight: '100vh', color: '#e2e8f0' }}>

      {/* Sidebar */}
      <div style={{ position: 'fixed', left: 0, top: 0, bottom: 0, width: '220px', background: '#080b14', borderRight: '1px solid #151b30', display: 'flex', flexDirection: 'column', zIndex: 10 }}>
        <div style={{ padding: '1.5rem 1.2rem 1rem', borderBottom: '1px solid #151b30' }}>
          <div style={{ fontSize: '1.3rem', fontWeight: 800, background: 'linear-gradient(135deg, #4f7df9, #38bdf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>SentimentIQ</div>
          <div style={{ fontSize: '0.65rem', color: '#3d4f70', marginTop: '0.2rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Product Intelligence</div>
        </div>

        <nav style={{ padding: '1rem 0.8rem', flex: 1 }}>
          <div style={{ fontSize: '0.6rem', color: '#3d4f70', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '0.5rem', paddingLeft: '0.4rem' }}>Navigation</div>
          {tabs.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: '0.7rem',
              padding: '0.6rem 0.8rem', marginBottom: '0.3rem',
              borderRadius: '8px', border: 'none', cursor: 'pointer', textAlign: 'left',
              background: activeTab === tab ? 'rgba(79,125,249,.12)' : 'transparent',
              color: activeTab === tab ? '#4f7df9' : '#64748b',
              borderLeft: activeTab === tab ? '2px solid #4f7df9' : '2px solid transparent',
              fontSize: '0.85rem', fontWeight: activeTab === tab ? 600 : 400,
            }}>
              <span>{tabIcons[tab]}</span>{tabLabels[tab]}
            </button>
          ))}

          {/* Categories list */}
          <div style={{ marginTop: '1.5rem' }}>
            <div style={{ fontSize: '0.6rem', color: '#3d4f70', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '0.5rem', paddingLeft: '0.4rem' }}>Categories</div>
            {categories.map(c => (
              <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.3rem 0.4rem', marginBottom: '0.2rem', borderRadius: '6px', cursor: 'pointer', background: selectedCategory === c.name ? 'rgba(79,125,249,.08)' : 'transparent' }}
                onClick={() => { setSelectedCategory(c.name); setActiveTab('dashboard'); }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: CATEGORY_COLORS[c.name] || '#4f7df9' }}></div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{c.name}</span>
                </div>
                <span style={{ fontSize: '0.65rem', fontWeight: 600, color: c.positive_rate > 50 ? '#22c55e' : c.positive_rate > 35 ? '#f59e0b' : '#f43f5e' }}>{c.positive_rate}%</span>
              </div>
            ))}
          </div>
        </nav>

        <div style={{ padding: '1rem', borderTop: '1px solid #151b30' }}>
          <div style={{ fontSize: '0.65rem', color: '#3d4f70', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.6rem' }}>System</div>
          {[
            { label: 'Records', value: '1.7M+' },
            { label: 'Predictions', value: `${stats.total_predictions || 0}` },
            { label: 'Best F1', value: '0.8109' },
            { label: 'Categories', value: `${stats.categories || 8}` },
          ].map(s => (
            <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{s.label}</span>
              <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: 600 }}>{s.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main */}
      <div style={{ marginLeft: '220px', minHeight: '100vh' }}>

        {/* Topbar */}
        <div style={{ background: '#080b14', borderBottom: '1px solid #151b30', padding: '1rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
              {tabLabels[activeTab]}
              {activeTab === 'dashboard' && selectedCategory !== 'all' && (
                <span style={{ fontSize: '0.75rem', color: '#4f7df9', marginLeft: '0.8rem', background: 'rgba(79,125,249,.1)', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>{selectedCategory}</span>
              )}
            </h1>
            <p style={{ margin: 0, fontSize: '0.72rem', color: '#3d4f70' }}>
              {activeTab === 'dashboard' && 'Real Amazon predictions from DistilBERT · 1,200 categorised reviews'}
              {activeTab === 'predict' && 'Analyse any product review or tweet instantly'}
              {activeTab === 'chat' && 'Ask questions about real product sentiment data'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {activeTab === 'dashboard' && (
              <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)}
                style={{ background: '#0c0f1a', border: '1px solid #1a1f38', borderRadius: '8px', padding: '0.4rem 0.8rem', color: '#e2e8f0', fontSize: '0.78rem', cursor: 'pointer' }}>
                <option value="all">All Categories</option>
                {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e', animation: 'pulse 2s infinite' }}></div>
              <span style={{ fontSize: '0.72rem', color: '#22c55e' }}>Live</span>
              <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}`}</style>
            </div>
          </div>
        </div>

        <div style={{ padding: '2rem' }}>

          {/* ── DASHBOARD ── */}
          {activeTab === 'dashboard' && (
            <div>
              {/* Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                {[
                  { label: 'Total Records', value: '1.7M+', sub: 'Tweets + Reviews', color: '#4f7df9', bg: 'rgba(79,125,249,.08)' },
                  { label: 'Best F1 Score', value: '0.8109', sub: 'DistilBERT · Amazon', color: '#a78bfa', bg: 'rgba(167,139,250,.08)' },
                  { label: 'Overall Positive', value: `${stats.positive_rate || 0}%`, sub: `${stats.positive_count || 0} positive reviews`, color: '#22c55e', bg: 'rgba(34,197,94,.08)' },
                  { label: 'Active Alerts', value: alerts.length, sub: 'Negative spikes', color: '#f43f5e', bg: 'rgba(244,63,94,.08)' },
                ].map(s => (
                  <div key={s.label} style={{ background: s.bg, border: `1px solid ${s.color}22`, borderRadius: '12px', padding: '1.2rem', position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: s.color, opacity: 0.6 }}></div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e2e8f0', marginTop: '0.4rem' }}>{s.label}</div>
                    <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '0.2rem' }}>{s.sub}</div>
                  </div>
                ))}
              </div>

              {/* Category bar chart */}
              <div style={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '14px', padding: '1.5rem', marginBottom: '1.5rem' }}>
                <h3 style={{ margin: '0 0 0.3rem', fontSize: '0.95rem', fontWeight: 700 }}>Sentiment by Category</h3>
                <p style={{ margin: '0 0 1rem', fontSize: '0.72rem', color: '#3d4f70' }}>Real DistilBERT predictions · 150 reviews per category · Click sidebar to filter</p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={categories} barSize={32}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#151b30" />
                    <XAxis dataKey="name" stroke="#3d4f70" fontSize={10} angle={-20} textAnchor="end" height={50} />
                    <YAxis stroke="#3d4f70" fontSize={10} unit="%" domain={[0, 100]} />
                    <Tooltip contentStyle={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '8px', fontSize: '0.8rem' }} formatter={(v) => `${v}%`} />
                    <Bar dataKey="positive_rate" name="Positive Rate" radius={[6, 6, 0, 0]}>
                      {categories.map(c => (
                        <Cell key={c.name} fill={CATEGORY_COLORS[c.name] || '#4f7df9'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Trend chart */}
              <div style={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '14px', padding: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>Sentiment Over Time</h3>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: '#3d4f70' }}>{selectedCategory === 'all' ? 'All categories' : selectedCategory} · 30-day view</p>
                  </div>
                  <span style={{ background: 'rgba(34,197,94,.1)', color: '#22c55e', border: '1px solid rgba(34,197,94,.2)', borderRadius: '6px', padding: '0.2rem 0.6rem', fontSize: '0.65rem', fontWeight: 600 }}>REAL DATA</span>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#151b30" />
                    <XAxis dataKey="date" stroke="#3d4f70" fontSize={10} />
                    <YAxis stroke="#3d4f70" fontSize={10} domain={[0, 100]} unit="%" />
                    <Tooltip contentStyle={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '8px', fontSize: '0.8rem' }} />
                    <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                    <Line type="monotone" dataKey="positive" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 3 }} name="Positive %" />
                    <Line type="monotone" dataKey="negative" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 3 }} name="Negative %" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* Opportunities */}
                <div style={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '14px', padding: '1.5rem' }}>
                  <h3 style={{ margin: '0 0 1rem', fontSize: '0.95rem', fontWeight: 700, color: '#38bdf8' }}>Product Opportunities</h3>
                  {opportunities.slice(0, 5).map((o, i) => (
                    <div key={o.product} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.7rem 0', borderBottom: i < 4 ? '1px solid #151b30' : 'none' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: `${CATEGORY_COLORS[o.product] || '#4f7df9'}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: CATEGORY_COLORS[o.product] || '#4f7df9', fontWeight: 700 }}>{i + 1}</div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>{o.product}</div>
                          <div style={{ fontSize: '0.68rem', color: '#3d4f70' }}>{o.total_reviews} reviews analysed</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontSize: '0.72rem', color: o.trend === 'rising' ? '#22c55e' : o.trend === 'falling' ? '#f43f5e' : '#f59e0b', fontWeight: 600 }}>
                          {o.trend === 'rising' ? '↑' : o.trend === 'falling' ? '↓' : '→'}
                        </span>
                        <div style={{ background: o.score > 50 ? 'rgba(34,197,94,.15)' : o.score > 35 ? 'rgba(245,158,11,.15)' : 'rgba(244,63,94,.15)', color: o.score > 50 ? '#22c55e' : o.score > 35 ? '#f59e0b' : '#f43f5e', borderRadius: '8px', padding: '0.25rem 0.6rem', fontSize: '0.78rem', fontWeight: 700 }}>{o.score}%</div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Alerts */}
                <div style={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '14px', padding: '1.5rem' }}>
                  <h3 style={{ margin: '0 0 1rem', fontSize: '0.95rem', fontWeight: 700, color: '#f43f5e' }}>Spike Alerts</h3>
                  {alerts.length > 0 ? alerts.map((a, i) => (
                    <div key={i} style={{ background: 'rgba(244,63,94,.04)', border: '1px solid rgba(244,63,94,.15)', borderRadius: '10px', padding: '0.9rem', marginBottom: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#fca5a5' }}>{a.product}</div>
                        <span style={{ background: 'rgba(244,63,94,.12)', color: '#f43f5e', borderRadius: '6px', padding: '0.15rem 0.5rem', fontSize: '0.65rem', fontWeight: 700 }}>{a.negative_rate}% negative</span>
                      </div>
                      <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '0.3rem' }}>High negative sentiment detected · Action recommended</div>
                    </div>
                  )) : (
                    <div style={{ padding: '1rem', textAlign: 'center', color: '#3d4f70', fontSize: '0.8rem' }}>No critical alerts at this time</div>
                  )}
                  <div style={{ padding: '0.7rem', background: 'rgba(245,158,11,.04)', border: '1px solid rgba(245,158,11,.15)', borderRadius: '8px', fontSize: '0.72rem', color: '#f59e0b', marginTop: '0.5rem' }}>
                    Alerts trigger when negative sentiment exceeds 60%
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── PREDICT ── */}
          {activeTab === 'predict' && (
            <div style={{ maxWidth: '640px' }}>
              <div style={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '14px', padding: '2rem' }}>
                <div style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(79,125,249,.05)', border: '1px solid rgba(79,125,249,.15)', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.68rem', color: '#4f7df9', fontWeight: 600, letterSpacing: '0.08em', marginBottom: '0.5rem' }}>HOW TO USE</div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.6 }}>Paste any Amazon product review or tweet. SentimentIQ will classify it as positive or negative and give you a business recommendation.</div>
                  <div style={{ marginTop: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    {[
                      '"The battery life on this phone is excellent, worth every penny"',
                      '"Terrible quality, broke after one week, very disappointed"',
                      '"Great headphones but the case feels cheap and flimsy"',
                    ].map(ex => (
                      <button key={ex} onClick={() => setPredictText(ex)} style={{ background: 'rgba(79,125,249,.08)', border: '1px solid rgba(79,125,249,.15)', borderRadius: '6px', padding: '0.4rem 0.7rem', fontSize: '0.72rem', color: '#94a3b8', cursor: 'pointer', textAlign: 'left' }}>
                        Try: {ex}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea value={predictText} onChange={e => { setPredictText(e.target.value); setPredictError(''); }}
                  placeholder="Paste a product review or customer tweet here..."
                  style={{ width: '100%', height: '130px', background: '#0c0f1a', border: '1px solid #1a1f38', borderRadius: '10px', padding: '0.9rem', color: '#e2e8f0', fontSize: '0.85rem', resize: 'vertical', boxSizing: 'border-box', outline: 'none' }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.3rem' }}>
                  <span style={{ fontSize: '0.68rem', color: '#3d4f70' }}>Min 10 characters</span>
                  <span style={{ fontSize: '0.68rem', color: predictText.length > 500 ? '#f43f5e' : '#3d4f70' }}>{predictText.length}/500</span>
                </div>

                {predictError && <div style={{ marginTop: '0.5rem', padding: '0.6rem 0.8rem', background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.25)', borderRadius: '8px', fontSize: '0.78rem', color: '#f43f5e' }}>⚠ {predictError}</div>}

                <button onClick={handlePredict} disabled={predictLoading} style={{ marginTop: '1rem', width: '100%', padding: '0.85rem', background: predictLoading ? '#151b30' : 'linear-gradient(135deg, #4f7df9, #38bdf8)', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '0.9rem', cursor: predictLoading ? 'not-allowed' : 'pointer' }}>
                  {predictLoading ? 'Analysing...' : 'Analyse Sentiment'}
                </button>

                {predictResult && (
                  <div style={{ marginTop: '1.5rem', padding: '1.2rem', background: predictResult.label === 'positive' ? 'rgba(34,197,94,.06)' : 'rgba(244,63,94,.06)', border: `1px solid ${predictResult.label === 'positive' ? 'rgba(34,197,94,.25)' : 'rgba(244,63,94,.25)'}`, borderRadius: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '0.8rem' }}>
                      <div style={{ fontSize: '2rem' }}>{predictResult.label === 'positive' ? '😊' : '😞'}</div>
                      <div>
                        <div style={{ fontSize: '1.3rem', fontWeight: 800, color: predictResult.label === 'positive' ? '#22c55e' : '#f43f5e', textTransform: 'uppercase' }}>{predictResult.label}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Confidence: {(predictResult.confidence * 100).toFixed(0)}%</div>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', background: 'rgba(255,255,255,.03)', borderRadius: '8px', padding: '0.7rem', lineHeight: 1.6 }}>
                      {predictResult.label === 'positive'
                        ? '✓ This review signals satisfied customers. Consider featuring similar feedback in your product listing to boost conversions.'
                        : '⚠ This review signals a customer issue. Reach out to the customer and address the problem before it affects your rating.'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── CHAT ── */}
          {activeTab === 'chat' && (
            <div style={{ maxWidth: '700px' }}>
              <div style={{ background: '#080b14', border: '1px solid #151b30', borderRadius: '14px', overflow: 'hidden' }}>

                {/* Chat header */}
                <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #151b30', display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #a78bfa, #4f7df9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 700, color: '#fff' }}>AI</div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>SentimentIQ Assistant</div>
                    <div style={{ fontSize: '0.68rem', color: '#3d4f70' }}>Powered by Llama 3 · Real Amazon data · 1,200 predictions</div>
                  </div>
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#22c55e' }}></div>
                    <span style={{ fontSize: '0.68rem', color: '#22c55e' }}>Online</span>
                  </div>
                </div>

                {/* Quick questions */}
                <div style={{ padding: '0.8rem 1.5rem', borderBottom: '1px solid #151b30', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {quickQuestions.map(q => (
                    <button key={q} onClick={() => setChatMsg(q)} style={{ background: 'rgba(167,139,250,.08)', border: '1px solid rgba(167,139,250,.2)', borderRadius: '20px', padding: '0.3rem 0.8rem', fontSize: '0.7rem', color: '#a78bfa', cursor: 'pointer', whiteSpace: 'nowrap' }}>{q}</button>
                  ))}
                </div>

                {/* Messages */}
                <div style={{ padding: '1.5rem', minHeight: '350px', maxHeight: '450px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {chatMessages.map((msg, i) => (
                    <div key={i} style={{ display: 'flex', gap: '0.8rem', alignItems: 'flex-start', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', flexShrink: 0, background: msg.role === 'user' ? 'rgba(79,125,249,.2)' : 'linear-gradient(135deg, #a78bfa, #4f7df9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, color: msg.role === 'user' ? '#4f7df9' : '#fff' }}>
                        {msg.role === 'user' ? 'U' : 'AI'}
                      </div>
                      <div style={{ maxWidth: '80%', padding: '0.8rem 1rem', borderRadius: msg.role === 'user' ? '12px 4px 12px 12px' : '4px 12px 12px 12px', background: msg.role === 'user' ? 'rgba(79,125,249,.12)' : 'rgba(167,139,250,.08)', border: `1px solid ${msg.role === 'user' ? 'rgba(79,125,249,.2)' : 'rgba(167,139,250,.15)'}`, fontSize: '0.82rem', color: '#e2e8f0', lineHeight: 1.7 }}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'linear-gradient(135deg, #a78bfa, #4f7df9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, color: '#fff' }}>AI</div>
                      <div style={{ padding: '0.8rem 1rem', borderRadius: '4px 12px 12px 12px', background: 'rgba(167,139,250,.08)', border: '1px solid rgba(167,139,250,.15)', fontSize: '0.82rem', color: '#64748b' }}>Thinking...</div>
                    </div>
                  )}
                </div>

                {/* Input */}
                <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #151b30', display: 'flex', gap: '0.7rem' }}>
                  <input value={chatMsg} onChange={e => setChatMsg(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleChat()}
                    placeholder="Ask about product sentiment, opportunities, or trends..."
                    style={{ flex: 1, padding: '0.8rem 1rem', background: '#0c0f1a', border: '1px solid #1a1f38', borderRadius: '10px', color: '#e2e8f0', fontSize: '0.85rem', outline: 'none' }} />
                  <button onClick={handleChat} disabled={chatLoading} style={{ padding: '0.8rem 1.2rem', background: chatLoading ? '#151b30' : 'linear-gradient(135deg, #a78bfa, #4f7df9)', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '0.85rem', cursor: chatLoading ? 'not-allowed' : 'pointer' }}>
                    Send →
                  </button>
                </div>

                <div style={{ padding: '0.6rem 1.5rem', borderTop: '1px solid #151b30', fontSize: '0.65rem', color: '#3d4f70' }}>
                  Disclaimer: Provides sentiment insights only. Not financial advice.
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}