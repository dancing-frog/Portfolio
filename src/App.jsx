import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  MapPin, 
  Terminal, 
  Code2, 
  Database, 
  Layout, 
  Cpu,
  Trophy,
  ExternalLink,
  ChevronRight,
  ChevronDown
} from 'lucide-react';

const GithubIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.02c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A4.8 4.8 0 0 0 8 18v4"></path>
  </svg>
);

const LinkedinIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path>
    <rect x="2" y="9" width="4" height="12"></rect>
    <circle cx="4" cy="4" r="2"></circle>
  </svg>
);

const Portfolio = () => {
  const [activeSection, setActiveSection] = useState('home');
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (id) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-300 font-sans selection:bg-cyan-500/30">
      
      {/* 1. HEADER / NAVIGATION */}
      <header 
        className={`fixed top-0 w-full z-50 transition-all duration-300 ${
          isScrolled ? 'bg-slate-950/80 backdrop-blur-md border-b border-slate-800 shadow-lg py-4' : 'bg-transparent py-6'
        }`}
      >
        <div className="max-w-6xl mx-auto px-6 md:px-12 flex flex-col md:flex-row justify-between items-center gap-4 md:gap-0">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => scrollTo('home')}>
            <Terminal className="text-cyan-400 h-6 w-6" />
            <span className="text-xl font-bold text-white tracking-tight">Vaibhav<span className="text-cyan-400">.</span></span>
          </div>
          
          <nav className="flex items-center space-x-6 text-sm font-medium">
            <button onClick={() => scrollTo('skills')} className="hover:text-cyan-400 transition-colors">Skills</button>
            <button onClick={() => scrollTo('projects')} className="hover:text-cyan-400 transition-colors">Projects</button>
            <button onClick={() => scrollTo('achievements')} className="hover:text-cyan-400 transition-colors">Achievements</button>
            
            <div className="h-4 w-px bg-slate-700 hidden md:block"></div>
            
            <div className="flex items-center space-x-4">
              <a href="https://github.com" target="_blank" rel="noreferrer" className="text-slate-400 hover:text-white transition-colors" aria-label="GitHub">
                <GithubIcon className="h-5 w-5" />
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="text-slate-400 hover:text-white transition-colors" aria-label="LinkedIn">
                <LinkedinIcon className="h-5 w-5" />
              </a>
            </div>
          </nav>
        </div>
      </header>

      <main className="pt-28 pb-20">
        {/* 2. HERO SECTION */}
        <section id="home" className="max-w-6xl mx-auto px-6 md:px-12 pt-16 md:pt-32 pb-24 md:pb-40 relative">
          {/* Background Glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] bg-cyan-900/20 rounded-full blur-[120px] -z-10 opacity-50 pointer-events-none"></div>
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-12">
            <div className="max-w-3xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-sm font-medium text-slate-300 mb-8">
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Available for new opportunities</span>
              </div>
              
              <h1 className="text-5xl md:text-7xl font-extrabold text-white tracking-tight leading-tight mb-6">
                Hi, I'm <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">Vaibhav Kalani</span>
              </h1>
              
              <p className="text-xl md:text-2xl font-medium text-slate-300 mb-6 leading-snug">
                Undergraduate Student in Computer & Communication Engineering at LNMIIT <span className="text-slate-500 text-lg md:text-xl font-normal">(Expected 2027)</span>
              </p>
              
              <p className="text-lg text-slate-400 leading-relaxed mb-10 max-w-2xl">
                Algorithmic programmer and frontend developer specialized in high-performance logic, AI integrations, and responsive user interfaces. 
                <span className="block mt-2 font-medium text-emerald-400/90">
                  <Trophy className="inline-block h-5 w-5 mr-2 -mt-1" />
                  Peak Codeforces rating of 1426.
                </span>
              </p>
              
              <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
                <a href="mailto:23ucc609@lnmiit.ac.in" className="flex items-center px-6 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg transition-all shadow-[0_0_20px_rgba(34,211,238,0.3)] hover:shadow-[0_0_25px_rgba(34,211,238,0.5)]">
                  <Mail className="mr-2 h-4 w-4" />
                  Contact Me
                </a>
                <div className="flex items-center px-6 py-3 bg-slate-900 border border-slate-800 rounded-lg text-slate-300">
                  <MapPin className="mr-2 h-4 w-4 text-cyan-400" />
                  Rajasthan, India
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. TECHNICAL SKILLS */}
        <section id="skills" className="py-20 bg-slate-900/50 border-y border-slate-800/50">
          <div className="max-w-6xl mx-auto px-6 md:px-12">
            <div className="flex items-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight">Technical Arsenal</h2>
              <div className="ml-6 h-px bg-slate-800 flex-grow"></div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Languages */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 hover:border-cyan-500/30 transition-colors group">
                <div className="flex items-center mb-4">
                  <div className="p-2 bg-slate-900 rounded-lg mr-4 group-hover:bg-cyan-900/30 transition-colors">
                    <Code2 className="h-6 w-6 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Languages</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['C/C++', 'Python', 'JavaScript'].map(skill => (
                    <span key={skill} className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-md text-sm text-slate-300 group-hover:border-slate-700 transition-colors">{skill}</span>
                  ))}
                </div>
              </div>

              {/* Web Development */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 hover:border-cyan-500/30 transition-colors group">
                <div className="flex items-center mb-4">
                  <div className="p-2 bg-slate-900 rounded-lg mr-4 group-hover:bg-cyan-900/30 transition-colors">
                    <Layout className="h-6 w-6 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Web Dev</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['React', 'HTML5', 'CSS3', 'Tailwind CSS'].map(skill => (
                    <span key={skill} className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-md text-sm text-slate-300 group-hover:border-slate-700 transition-colors">{skill}</span>
                  ))}
                </div>
              </div>

              {/* Core Engineering */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 hover:border-cyan-500/30 transition-colors group">
                <div className="flex items-center mb-4">
                  <div className="p-2 bg-slate-900 rounded-lg mr-4 group-hover:bg-cyan-900/30 transition-colors">
                    <Cpu className="h-6 w-6 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Core Eng</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['Data Structures', 'Algorithms', 'System Design'].map(skill => (
                    <span key={skill} className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-md text-sm text-slate-300 group-hover:border-slate-700 transition-colors">{skill}</span>
                  ))}
                </div>
              </div>

              {/* Developer Tools */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 hover:border-cyan-500/30 transition-colors group">
                <div className="flex items-center mb-4">
                  <div className="p-2 bg-slate-900 rounded-lg mr-4 group-hover:bg-cyan-900/30 transition-colors">
                    <Database className="h-6 w-6 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Dev Tools</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['Git', 'GitHub', 'Linux', 'CLI'].map(skill => (
                    <span key={skill} className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-md text-sm text-slate-300 group-hover:border-slate-700 transition-colors">{skill}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. FEATURED PROJECTS */}
        <section id="projects" className="py-24">
          <div className="max-w-6xl mx-auto px-6 md:px-12">
            <div className="flex items-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight">Featured Work</h2>
              <div className="ml-6 h-px bg-slate-800 flex-grow"></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              
              {/* Project 1 */}
              <div className="group bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:-translate-y-2 transition-all duration-300 hover:shadow-[0_20px_40px_-15px_rgba(34,211,238,0.15)] hover:border-cyan-500/50 flex flex-col">
                <div className="h-48 bg-slate-800 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-cyan-900/40 to-slate-900 z-10"></div>
                  {/* Abstract placeholder visual */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-30 group-hover:scale-110 transition-transform duration-700">
                     <Layout className="w-24 h-24 text-cyan-400" />
                  </div>
                </div>
                <div className="p-6 flex flex-col flex-grow">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-xl font-bold text-white group-hover:text-cyan-400 transition-colors">Split-the-Bill Calculator</h3>
                  </div>
                  <p className="text-slate-400 text-sm leading-relaxed mb-6 flex-grow">
                    A lightning-fast, client-side expense divider that computes custom tax and tip allocations dynamically. Uses local browser persistence for zero-overhead performance.
                  </p>
                  <div className="mb-6 flex flex-wrap gap-2">
                    {['React', 'Vite', 'Tailwind', 'LocalStorage'].map(tech => (
                      <span key={tech} className="text-xs font-medium px-2 py-1 bg-slate-950 border border-slate-800 rounded text-cyan-400/80">{tech}</span>
                    ))}
                  </div>
                  <div className="flex space-x-4 mt-auto">
                    <a href="#" className="flex items-center text-sm font-medium text-white hover:text-cyan-400 transition-colors">
                      <ExternalLink className="mr-1.5 h-4 w-4" /> Live Tool
                    </a>
                    <a href="#" className="flex items-center text-sm font-medium text-slate-400 hover:text-white transition-colors">
                      <GithubIcon className="mr-1.5 h-4 w-4" /> Source
                    </a>
                  </div>
                </div>
              </div>

              {/* Project 2 */}
              <div className="group bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:-translate-y-2 transition-all duration-300 hover:shadow-[0_20px_40px_-15px_rgba(16,185,129,0.15)] hover:border-emerald-500/50 flex flex-col">
                <div className="h-48 bg-slate-800 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/40 to-slate-900 z-10"></div>
                  <div className="absolute inset-0 flex items-center justify-center opacity-30 group-hover:scale-110 transition-transform duration-700">
                     <Cpu className="w-24 h-24 text-emerald-400" />
                  </div>
                </div>
                <div className="p-6 flex flex-col flex-grow">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-xl font-bold text-white group-hover:text-emerald-400 transition-colors">Raseed</h3>
                  </div>
                  <p className="text-slate-400 text-sm leading-relaxed mb-6 flex-grow">
                    An intelligent multimodal receipt manager that parses document images, processes natural language queries, and builds custom budgeting roadmaps using a RAG architecture.
                  </p>
                  <div className="mb-6 flex flex-wrap gap-2">
                    {['Python', 'Gemini API', 'Firestore', 'Google SDK'].map(tech => (
                      <span key={tech} className="text-xs font-medium px-2 py-1 bg-slate-950 border border-slate-800 rounded text-emerald-400/80">{tech}</span>
                    ))}
                  </div>
                  <div className="flex space-x-4 mt-auto">
                    <a href="#" className="flex items-center text-sm font-medium text-slate-400 hover:text-white transition-colors">
                      <GithubIcon className="mr-1.5 h-4 w-4" /> View Details
                    </a>
                  </div>
                </div>
              </div>

              {/* Project 3 */}
              <div className="group bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:-translate-y-2 transition-all duration-300 hover:shadow-[0_20px_40px_-15px_rgba(167,139,250,0.15)] hover:border-violet-500/50 flex flex-col">
                <div className="h-48 bg-slate-800 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-violet-900/40 to-slate-900 z-10"></div>
                  <div className="absolute inset-0 flex items-center justify-center opacity-30 group-hover:scale-110 transition-transform duration-700">
                     <Terminal className="w-24 h-24 text-violet-400" />
                  </div>
                </div>
                <div className="p-6 flex flex-col flex-grow">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-xl font-bold text-white group-hover:text-violet-400 transition-colors">CyBot</h3>
                  </div>
                  <p className="text-slate-400 text-sm leading-relaxed mb-6 flex-grow">
                    Production-grade community manager automating secure role allocation by executing authentication pipelines across GitHub and institutional Gmail APIs.
                  </p>
                  <div className="mb-6 flex flex-wrap gap-2">
                    {['Python', 'Discord.py', 'REST APIs'].map(tech => (
                      <span key={tech} className="text-xs font-medium px-2 py-1 bg-slate-950 border border-slate-800 rounded text-violet-400/80">{tech}</span>
                    ))}
                  </div>
                  <div className="flex space-x-4 mt-auto">
                    <a href="#" className="flex items-center text-sm font-medium text-slate-400 hover:text-white transition-colors">
                      <GithubIcon className="mr-1.5 h-4 w-4" /> Source Code
                    </a>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* 5. SELECTED ACHIEVEMENTS */}
        <section id="achievements" className="py-20 bg-slate-900/50 border-y border-slate-800/50 relative overflow-hidden">
           {/* Decorative Element */}
           <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-900/10 rounded-full blur-[80px] -z-10 pointer-events-none"></div>

          <div className="max-w-4xl mx-auto px-6 md:px-12">
            <div className="flex items-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight">Milestones</h2>
              <div className="ml-6 h-px bg-slate-800 flex-grow"></div>
            </div>

            <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-800 before:to-transparent">
              
              {/* Achievement 1 */}
              <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-950 bg-slate-800 group-hover:bg-cyan-500 group-hover:shadow-[0_0_15px_rgba(34,211,238,0.5)] transition-all shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10">
                  <Trophy className="w-4 h-4 text-slate-300 group-hover:text-slate-950" />
                </div>
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-6 rounded-2xl bg-slate-900 border border-slate-800 group-hover:border-cyan-500/30 transition-colors">
                  <div className="flex flex-col space-y-1">
                    <span className="text-cyan-400 text-sm font-semibold tracking-wide uppercase">Google</span>
                    <h4 className="text-lg font-bold text-white">Google Agentic AI Day</h4>
                  </div>
                  <p className="mt-3 text-slate-400 text-sm leading-relaxed">
                    Shortlisted among top 700 teams out of 9,100+ competing developers in Bangalore. Showcased strong proficiency in applying AI architectures.
                  </p>
                </div>
              </div>

              {/* Achievement 2 */}
              <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group">
                <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-950 bg-slate-800 group-hover:bg-emerald-500 group-hover:shadow-[0_0_15px_rgba(16,185,129,0.5)] transition-all shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10">
                  <Code2 className="w-4 h-4 text-slate-300 group-hover:text-slate-950" />
                </div>
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-6 rounded-2xl bg-slate-900 border border-slate-800 group-hover:border-emerald-500/30 transition-colors">
                  <div className="flex flex-col space-y-1">
                    <span className="text-emerald-400 text-sm font-semibold tracking-wide uppercase">Codeforces</span>
                    <h4 className="text-lg font-bold text-white">Problem Setter</h4>
                  </div>
                  <p className="mt-3 text-slate-400 text-sm leading-relaxed">
                    Authored original algorithmic tracking problems for a Codeforces collegiate contest, contributing to the competitive programming community.
                  </p>
                </div>
              </div>

              {/* Achievement 3 */}
              <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group">
                <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-950 bg-slate-800 group-hover:bg-violet-500 group-hover:shadow-[0_0_15px_rgba(167,139,250,0.5)] transition-all shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10">
                  <Terminal className="w-4 h-4 text-slate-300 group-hover:text-slate-950" />
                </div>
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-6 rounded-2xl bg-slate-900 border border-slate-800 group-hover:border-violet-500/30 transition-colors">
                  <div className="flex flex-col space-y-1">
                    <span className="text-violet-400 text-sm font-semibold tracking-wide uppercase">Problem Solving</span>
                    <h4 className="text-lg font-bold text-white">Algorithm Mastery</h4>
                  </div>
                  <p className="mt-3 text-slate-400 text-sm leading-relaxed">
                    Solved 700+ problems across LeetCode, Codeforces, and GeeksforGeeks. Continuously honing data structure implementation and optimization skills.
                  </p>
                </div>
              </div>

            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-800 py-10 bg-slate-950 text-center">
        <div className="max-w-6xl mx-auto px-6 md:px-12 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-slate-500 text-sm">
            &copy; {new Date().getFullYear()} Vaibhav Kalani. All rights reserved.
          </p>
          <div className="flex space-x-4">
             <a href="https://github.com" className="text-slate-500 hover:text-cyan-400 transition-colors">
                <span className="sr-only">GitHub</span>
                <GithubIcon className="h-5 w-5" />
             </a>
             <a href="https://linkedin.com" className="text-slate-500 hover:text-cyan-400 transition-colors">
                <span className="sr-only">LinkedIn</span>
                <LinkedinIcon className="h-5 w-5" />
             </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Portfolio;
