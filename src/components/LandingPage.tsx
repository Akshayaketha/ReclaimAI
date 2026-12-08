import React from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/demoData';
import { useReclaim } from '../services/store';
import { BrandLogo } from './BrandLogo';
import { ItemVisual } from './ItemVisual';

export const LandingPage: React.FC = () => {
  const { setView, setSelectedMatchId, isAuthenticated, reports, matches, stats } = useReclaim();

  const recentFoundItems = reports.filter((r) => r.type === 'found').slice(0, 4);

  const handleOpenItemInMatching = (foundId: string) => {
    const linkedMatch = matches.find((m) => m.foundReportId === foundId);
    if (linkedMatch) {
      setSelectedMatchId(linkedMatch.id);
      setView('matching');
    } else {
      setView('report-lost');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#202433]">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-30 border-b border-[#EAEAF0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-6">
          <BrandLogo onClick={() => setView('landing')} />

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#777D8C] md:flex">
            <a href="#how-it-works" className="transition hover:text-[#202433]">
              How It Works
            </a>
            <a href="#recent-items" className="transition hover:text-[#202433]">
              Recent Found Items
            </a>
            <button
              type="button"
              onClick={() => setView('matching')}
              className="transition hover:text-[#202433]"
            >
              AI Matching
            </button>
            <button
              type="button"
              onClick={() => setView('activity')}
              className="transition hover:text-[#202433]"
            >
              Agent Center
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => setView('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#5548C2]"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#202433] transition hover:bg-[#F8F8F6]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setView('signup')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6558D3] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#5548C2]"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-[1280px] px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-lg bg-[#F1F0FA] px-3 py-1 text-xs font-semibold text-[#6558D3]">
              <Sparkles className="h-3.5 w-3.5" />
              Your campus. Your belongings. Found.
            </p>
            <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-[#202433] sm:text-5xl lg:leading-[1.1]">
              Lost something? Let AI find it.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#777D8C] sm:text-lg">
              RECLAIM AI coordinates five specialized agents—vision feature extraction, attribute
              standardization, weighted match ranking, blind ownership verification, and campus
              handover coordination—to reunite students with lost items safely.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setView('report-lost')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#5548C2]"
              >
                Report Lost Item
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setView('report-found')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAEAF0] bg-white px-6 py-3 text-sm font-semibold text-[#202433] transition hover:bg-[#F8F8F6]"
              >
                Report Found Item
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="px-3 py-2 text-sm font-semibold text-[#6558D3] hover:underline"
                >
                  Sign in to workspace
                </button>
              )}
            </div>

            {/* Clean Inline Metrics */}
            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-[#EAEAF0] pt-8">
              <div>
                <p className="font-display text-2xl font-bold text-[#202433] tabular-nums sm:text-3xl">
                  {stats.totalReported}
                </p>
                <p className="mt-1 text-xs font-medium text-[#777D8C]">Items reported</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#6558D3] tabular-nums sm:text-3xl">
                  {stats.potentialMatches}
                </p>
                <p className="mt-1 text-xs font-medium text-[#777D8C]">Potential matches</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#259B72] tabular-nums sm:text-3xl">
                  {stats.successfulRecoveries}
                </p>
                <p className="mt-1 text-xs font-medium text-[#777D8C]">Successful recoveries</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white p-3 shadow-sm">
              <img
                src={HERO_IMAGE_URL}
                alt="Campus student commons and recovery intake desk"
                className="h-[360px] w-full rounded-xl object-cover sm:h-[420px]"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-2 py-1.5 text-xs text-[#777D8C]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#202433]">
                  <ShieldCheck className="h-4 w-4 text-[#259B72]" />
                  Private ownership secrets remain hidden from finders
                </span>
                <span className="font-mono text-[11px] text-[#6558D3]">5 Specialized Agents</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-[#EAEAF0] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-[1280px] px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#6558D3] uppercase">
              Workflow
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#202433] sm:text-3xl">
              Structured AI recovery with human-in-the-loop verification
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Visual & Text Intake',
                desc: 'Image Intelligence and Description Analyst standardize photos, colors, brands, and campus locations.',
                icon: Layers,
              },
              {
                step: '02',
                title: 'Weighted Match Ranking',
                desc: 'Match Detective compares 6 weighted signals and flags contradictions without guessing on category alone.',
                icon: Bot,
              },
              {
                step: '03',
                title: 'Blind Ownership Check',
                desc: 'Ownership Verification tests private owner-only details against claimant answers before revealing handoff.',
                icon: ShieldCheck,
              },
              {
                step: '04',
                title: 'Approved Handover',
                desc: 'Recovery Coordinator notifies owners and schedules desk pickup after human administrator approval.',
                icon: CheckCircle2,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-[#EAEAF0] bg-[#F8F8F6] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#6558D3] shadow-2xs">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#777D8C]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-base font-semibold text-[#202433]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#777D8C]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Found Items Preview */}
      <section id="recent-items" className="mx-auto max-w-[1280px] px-6 py-16 lg:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#6558D3] uppercase">
              Campus Feed
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#202433]">
              Recently found across campus
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setView(isAuthenticated ? 'found-items' : 'login')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6558D3] hover:underline"
          >
            Browse all found items
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {recentFoundItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpenItemInMatching(item.id)}
              className="group overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white text-left transition hover:border-[#A99CEB]"
            >
              <div className="h-40 w-full border-b border-[#EAEAF0]">
                <ItemVisual
                  src={item.imageUrl}
                  alt={item.itemName}
                  category={item.category}
                  className="h-full w-full"
                />
              </div>
              <div className="p-4">
                <p className="text-[11px] font-semibold text-[#6558D3]">{item.category}</p>
                <h3 className="mt-1 truncate font-display text-sm font-semibold text-[#202433]">
                  {item.itemName}
                </h3>
                <p className="mt-1.5 flex items-center gap-1 truncate text-xs text-[#777D8C]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.location}</span>
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
