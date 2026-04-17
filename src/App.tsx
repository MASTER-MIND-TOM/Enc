/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Shield, Lock, Users, FileCode, CheckCircle, Zap } from 'lucide-react';
import { db } from './lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';

export default function App() {
  const [stats, setStats] = useState({ totalFiles: 0, totalUsers: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'stats', 'global'), (doc) => {
      if (doc.exists()) {
        setStats(doc.data() as any);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return (
    <div className="min-h-screen bg-neutral-900 text-neutral-100 font-mono selection:bg-cyan-500 selection:text-neutral-900 overflow-hidden relative">
      {/* Decorative Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>
      
      {/* Background Glow */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-cyan-900/20 blur-[120px] rounded-full"></div>
        <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-blue-900/20 blur-[120px] rounded-full"></div>
      </div>

      <main className="relative z-10 max-w-5xl mx-auto px-6 pt-24 pb-12">
        <header className="mb-16">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex items-center gap-3 mb-4"
          >
            <div className="p-2 bg-cyan-500 rounded-lg">
              <Shield className="w-8 h-8 text-neutral-900" />
            </div>
            <h1 className="text-3xl font-bold tracking-tighter text-white uppercase italic">
              HTML Protector Bot
            </h1>
          </motion.div>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-neutral-400 max-w-2xl text-lg leading-relaxed border-l-2 border-cyan-500 pl-4"
          >
            Advanced HTML encryption and obfuscation service. Protect your source code from unauthorized access, copying, and debugging via our Telegram bot.
          </motion.p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
          <StatCard 
            icon={<Users className="w-6 h-6 text-cyan-400" />}
            label="Protected Users"
            value={stats.totalUsers}
            delay={0.2}
          />
          <StatCard 
            icon={<FileCode className="w-6 h-6 text-blue-400" />}
            label="Files Encrypted"
            value={stats.totalFiles}
            delay={0.3}
          />
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-16 px-4">
          <FeatureItem 
            icon={<Lock className="w-5 h-5" />}
            title="Domain Lock"
            description="Tie your content to a specific domain index."
          />
          <FeatureItem 
            icon={<Zap className="w-5 h-5" />}
            title="JS Obfuscation"
            description="Multilevel script scrambling for anti-reversing."
          />
          <FeatureItem 
            icon={<CheckCircle className="w-5 h-5" />}
            title="Anti-Debug"
            description="Automatic loop triggers if DevTools are opened."
          />
        </section>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="p-8 border border-neutral-800 rounded-2xl bg-neutral-900/50 backdrop-blur-sm text-center"
        >
          <h2 className="text-xl font-bold mb-4 text-white uppercase tracking-widest">Get Started</h2>
          <p className="text-neutral-500 mb-6 italic">Connect with our secure gateway on Telegram to protect your files.</p>
          <a 
            href={`https://t.me/placeholder_bot`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-8 py-4 bg-cyan-500 text-neutral-900 font-bold rounded-full hover:bg-cyan-400 transition-all hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(6,182,212,0.3)]"
          >
            Open Telegram Bot <Zap className="w-4 h-4 fill-current" />
          </a>
        </motion.div>
      </main>

      <footer className="relative z-10 py-12 border-t border-neutral-800 mt-auto text-center">
        <p className="text-neutral-600 text-sm">
          &copy; 2026 HTML Protector & Obfuscator Pro. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

function StatCard({ icon, label, value, delay }: { icon: any, label: string, value: number, delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay }}
      className="p-6 border border-neutral-800 rounded-xl bg-neutral-900/80 hover:border-cyan-500/50 transition-colors group relative overflow-hidden"
    >
      <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
        {icon}
      </div>
      <div className="flex items-center gap-4 mb-2">
        <div className="p-2 bg-neutral-800 rounded-lg group-hover:bg-neutral-700 transition-colors">
          {icon}
        </div>
        <span className="text-neutral-500 uppercase text-xs tracking-widest font-bold">
          {label}
        </span>
      </div>
      <div className="text-4xl font-bold text-white tabular-nums tracking-tighter">
        {value.toLocaleString()}
      </div>
    </motion.div>
  );
}

function FeatureItem({ icon, title, description }: { icon: any, title: string, description: string }) {
  return (
    <div className="flex flex-col gap-3 group">
      <div className="flex items-center gap-2">
        <div className="text-cyan-500">{icon}</div>
        <h3 className="font-bold text-white uppercase text-sm tracking-widest">{title}</h3>
      </div>
      <p className="text-neutral-500 text-sm leading-relaxed border-l border-neutral-800 pl-4 group-hover:border-cyan-500 transition-colors">
        {description}
      </p>
    </div>
  );
}

