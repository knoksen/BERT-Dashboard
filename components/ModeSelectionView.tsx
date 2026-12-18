import React, {useMemo, useState} from 'react';
import { AppMode } from '../types';
import { BrainCircuitIcon, ShieldCheckIcon, FeatherIcon, WrenchIcon, GiftIcon, BookOpenIcon, ScaleIcon, ClipboardListIcon, BriefcaseIcon, ChefHatIcon, DumbbellIcon, FileTextIcon, GlobeIcon, CreditCardIcon, ScrollIcon, MoonIcon, FileCheckIcon, GithubIcon, MegaphoneIcon, PaintBrushIcon, NewspaperIcon } from './shared/IconComponents';


interface ModeSelectionViewProps { onModeSelect: (mode: AppMode) => void; }
const tools: { mode: AppMode, icon: React.ElementType, title: string, description: string, isNew?: boolean }[] = [
    { mode: 'DARKBERT', icon: BrainCircuitIcon, title: 'DarkBERT Studio', description: 'Simulate fine-tuning a cybersecurity model and chat with the result.' },
    { mode: 'ARTIST', icon: ShieldCheckIcon, title: 'Artist Scam Detector', description: 'Analyze emails and messages for potential scams targeting artists.' },
    { mode: 'STORYBERT', icon: FeatherIcon, title: 'StoryBERT Studio', description: 'Collaborate with an AI to generate story ideas, premises, and content.' },
    { mode: 'CARBERT', icon: WrenchIcon, title: 'CarBERT Garage', description: 'Generate detailed profiles for classic cars and ask technical questions.' },
    { mode: 'ANNIBERT', icon: GiftIcon, title: 'AnniBERT Planner', description: 'Get personalized ideas for gifts, activities, and messages for any occasion.' },
    { mode: 'BARTHOLOMEW', icon: BookOpenIcon, title: "BERTholomew's Library", description: 'Generate research briefs on historical topics and explore them with an AI historian.' },
    { mode: 'LABERT', icon: ScaleIcon, title: 'LaBERT Legal Assistant', description: 'Analyze legal situations and documents. For research purposes only.' },
    { mode: 'CONTRACTBERT', icon: FileCheckIcon, title: 'ContractBERT Analyzer', description: 'Analyze legal documents to identify key clauses, obligations, and risks.' },
    { mode: 'LIVEBERT', icon: ClipboardListIcon, title: 'LiveBERT Stagehand', description: 'Generate production plans for live events and chat with an AI producer.' },
    { mode: 'ROBERTA', icon: BriefcaseIcon, title: "RoBERTa's Career Clinic", description: 'Optimize your resume and practice for interviews with an AI career coach.' },
    { mode: 'ROBERTO', icon: ChefHatIcon, title: "RoBERTo's Kitchen", description: 'Generate recipes from ingredients you have and get cooking assistance.' },
    { mode: 'FITBERT', icon: DumbbellIcon, title: 'FitBERT Coach', description: 'Generate personalized workout plans and get AI-powered fitness coaching.' },
    { mode: 'DOCUBERT', icon: FileTextIcon, title: 'DocuBERT Analyzer', description: 'Paste any text to get a summary and ask questions about its content.' },
    { mode: 'TRAVELBERT', icon: GlobeIcon, title: 'TravelBERT Planner', description: 'Get a custom travel itinerary and chat with an AI travel concierge.' },
    { mode: 'FINANCEBERT', icon: CreditCardIcon, title: 'FinanceBERT Gateway', description: 'Generate backend and frontend code for popular payment services.' },
    { mode: 'QUESTBERT', icon: ScrollIcon, title: 'QuestBERT Generator', description: 'Generate RPG quests and chat with an AI Dungeon Master.' },
    { mode: 'DREAMBERT', icon: MoonIcon, title: 'DreamBERT Analyzer', description: 'Describe your dream to receive an AI-powered interpretation and analysis.' },
    { mode: 'GITBERT', icon: GithubIcon, title: 'GitBERT Previewer', description: 'Generate a professional README.md file for your GitHub repository.' },
    { mode: 'LAUNCHBERT', icon: MegaphoneIcon, title: 'LaunchBERT Launcher', description: 'Create a complete set of marketing assets for your next product launch.' },
    { mode: 'ARTISANBERT', icon: PaintBrushIcon, title: 'ArtisanBERT Studio', description: 'Develop art concepts locally; image generation requires Gemini.' },
    { mode: 'NEWSBERT', icon: NewspaperIcon, title: 'NewsBERT Analyzer', description: 'Live web research with cited sources (Gemini required).' },
];


const groups: Record<string,AppMode[]> = {
  'Engineering & security': ['DARKBERT','ARTIST','CARBERT','GITBERT','FINANCEBERT'],
  'Research & documents': ['BARTHOLOMEW','DOCUBERT','CONTRACTBERT','LABERT','NEWSBERT'],
  'Creative studio': ['STORYBERT','ARTISANBERT','QUESTBERT','DREAMBERT','LAUNCHBERT'],
  'Life & planning': ['ANNIBERT','LIVEBERT','ROBERTA','ROBERTO','FITBERT','TRAVELBERT']
};
const ModeSelectionView: React.FC<ModeSelectionViewProps> = ({onModeSelect}) => {
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('All tools');
  const filtered=useMemo(()=>tools.filter(t=>(category==='All tools'||groups[category].includes(t.mode)) && (t.title+' '+t.description).toLowerCase().includes(query.trim().toLowerCase())),[query,category]);
  return <section className="bert-workspace">
    <div className="bert-section-title">
      <div><h2>Workspaces</h2><p>{filtered.length} of {tools.length} assistants</p></div>
      <label className="bert-search"><span aria-hidden="true">⌕</span><input aria-label="Search assistants" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search assistants..." /></label>
    </div>
    <div className="bert-tabs" aria-label="Assistant category">
      {['All tools',...Object.keys(groups)].map(g=><button key={g} type="button" aria-pressed={category===g} onClick={()=>setCategory(g)}>{g}</button>)}
    </div>
    <div className="bert-grid">
      {filtered.map(tool=>{
        const Icon=tool.icon;
        const group=Object.keys(groups).find(g=>groups[g].includes(tool.mode))!;
        const color=Object.keys(groups).indexOf(group);
        return <button key={tool.mode} type="button" className={'bert-tool bert-color-'+color} onClick={()=>onModeSelect(tool.mode)}>
          <div className="bert-tool-top"><span className="bert-tool-icon"><Icon className="w-6 h-6" /></span><span aria-hidden="true" className="bert-arrow">↗</span></div>
          <h3>{tool.title}</h3><p>{tool.description}</p>
          <span className="bert-tool-category">{group}</span>
        </button>;
      })}
    </div>
    {!filtered.length && <p className="bert-empty">No assistants match your search.</p>}
  </section>;
};
export default ModeSelectionView;
