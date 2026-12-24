import { useRef, useState } from 'react';
import { Hammer, Plus, ScrollText, Sparkles, Upload } from 'lucide-react';
import { playChimeChord } from '../engine/audioAmbient';
import type { StateUpdater } from '../engine/storage';
import type { Scenario, UserState } from '../types/world';
import { IsometricCourtyard } from './IsometricCourtyard';

interface CreationForgeProps {
  state: UserState;
  updater: StateUpdater;
  onPlayScenario: (scenarioId: string) => void;
  onToast: (msg: string) => void;
}

interface DraftChoice {
  text: string;
  endingTitle: string;
  endingPoem: string;
  sealName: string;
}

export function CreationForge({
  state,
  updater,
  onPlayScenario,
  onToast,
}: CreationForgeProps) {
  const [subTab, setSubTab] = useState<'courtyard' | 'scroll'>('courtyard');
  const importScrollRef = useRef<HTMLInputElement | null>(null);

  // Scroll Builder state
  const [scTitle, setScTitle] = useState('');
  const [scDynasty, setScDynasty] = useState('魏晋 · 竹林');
  const [scYear, setScYear] = useState('正始年间');
  const [scRole, setScRole] = useState('携琴访友的山林隐客');
  const [scOpening, setScOpening] = useState('');
  const [scChoices, setScChoices] = useState<DraftChoice[]>([
    {
      text: '抚琴一曲，与竹林群贤长啸共饮',
      endingTitle: '广陵余韵',
      endingPoem: '清风入竹林，孤琴动星辰。不问魏晋事，自在作闲人。',
      sealName: '竹林清音',
    },
    {
      text: '燃灯记言，留下乱世中的风骨诗篇',
      endingTitle: '秉笔存真',
      endingPoem: '寒夜一灯明，字字见赤诚。千秋风骨在，山河自有名。',
      sealName: '魏晋风骨',
    },
  ]);

  const handleSaveCustomScenario = () => {
    const title = scTitle.trim();
    const opening = scOpening.trim();
    if (!title || !opening) {
      onToast('请至少填写卷轴名称与开篇叙事');
      return;
    }
    const validChoices = scChoices.filter((c) => c.text.trim() && c.endingTitle.trim());
    if (validChoices.length < 1) {
      onToast('请至少填写一条有效抉择与结局');
      return;
    }

    const id = `custom-${Date.now()}`;
    const endings: Scenario['endings'] = {};
    const choices = validChoices.map((c, idx) => {
      const endKey = `end-${idx + 1}`;
      endings[endKey] = {
        id: endKey,
        title: c.endingTitle.trim(),
        poem: c.endingPoem.trim() || '山河入卷梦初成，一念清风万古情。',
        epilogue: `你在《${title}》中选择了「${c.text.trim()}」，成就了一段独属于你的时空记忆。`,
        historicalEcho: `此卷轴由行者「${state.travelerName}」亲手创造于太虚洞天。`,
        sealName: c.sealName.trim() || title.slice(0, 4),
        schoolTint: 'free',
        bonus: { spirit: 2 },
      };
      return {
        id: `c-${idx + 1}`,
        text: c.text.trim(),
        tendency: 'free' as const,
        effect: { spirit: 1, dao: 1 },
        nextNodeId: endKey,
        outcomeNote: `你踏上了通往「${c.endingTitle.trim()}」的道路。`,
      };
    });

    const scenario: Scenario = {
      id,
      dynastyId: 'custom',
      dynastyLabel: scDynasty.trim() || '自创纪年',
      eraYear: scYear.trim() || '无定年',
      title,
      subtitle: opening.slice(0, 46) + (opening.length > 46 ? '…' : ''),
      role: scRole.trim() || '云游过客',
      atmosphere: opening.slice(0, 60),
      featuredFigures: [state.travelerName],
      accentColor: '#7a9e71',
      startNodeId: 'n1',
      isCustom: true,
      nodes: {
        n1: {
          id: 'n1',
          act: '第一幕 · 缘起',
          title: '时空初逢',
          location: scDynasty.trim() || '太虚幻境',
          seasonTime: scYear.trim() || '此刻',
          narrative: opening.split('\n').filter(Boolean),
          choices,
        },
      },
      endings,
    };

    updater.saveCustomScenario(scenario);
    updater.addStats({ spirit: 3, dao: 1 });
    updater.addJournal({
      category: 'forge',
      title: `创作新卷轴《${title}》`,
      summary: `${scDynasty} · 含 ${validChoices.length} 条分支结局`,
    });
    playChimeChord(state.soundEnabled);
    onToast(`《${title}》已入历代星河（风骨+3 · 道心+1）`);
    setScTitle('');
    setScOpening('');
    onPlayScenario(id);
  };

  const handleImportScenario = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Scenario;
        if (!parsed.title || !parsed.nodes || !parsed.endings || !parsed.startNodeId) {
          throw new Error('格式无效');
        }
        const imported: Scenario = {
          ...parsed,
          id: parsed.id || `custom-${Date.now()}`,
          isCustom: true,
        };
        updater.saveCustomScenario(imported);
        onToast(`已导入卷轴《${imported.title}》`);
      } catch {
        onToast('导入失败：请确认是有效的卷轴 JSON');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="page-fade">
      <div className="toolbar-row">
        <div>
          <h2 className="section-title">壶中造物</h2>
          <p className="section-sub">
            2.5D 水墨洞天随心营造，一卷墨痕演古今。
          </p>
        </div>

        <div className="filter-group">
          <button
            className={`btn-ghost ${subTab === 'courtyard' ? 'active' : ''}`}
            onClick={() => setSubTab('courtyard')}
          >
            <Hammer size={14} /> 2.5D 洞天营造
          </button>
          <button
            className={`btn-ghost ${subTab === 'scroll' ? 'active' : ''}`}
            onClick={() => setSubTab('scroll')}
          >
            <ScrollText size={14} /> 卷轴工坊
          </button>
        </div>
      </div>

      {subTab === 'courtyard' ? (
        <IsometricCourtyard
          state={state}
          updater={updater}
          initialMode="build"
          height="clamp(500px, calc(100vh - 195px), 600px)"
          onEnterPortal={() => onPlayScenario('pre-qin-hangu')}
          onToast={onToast}
        />
      ) : (
        <section className="panel" style={{ padding: '22px 26px', maxWidth: 1120, margin: '0 auto' }}>
          <div className="section-heading">
            <div>
              <h3 className="section-title">卷轴工坊 · 自创朝代剧本</h3>
              <p className="section-sub">
                编写后立即加入「历代穿越」星河时间轴，可随时试玩或导出 JSON 与朋友共创。
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-ghost" onClick={() => importScrollRef.current?.click()}>
                <Upload size={14} /> 导入卷轴
              </button>
              <input
                ref={importScrollRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportScenario(f);
                }}
              />
            </div>
          </div>

          <div className="forge-scroll-grid">
            <div>
              <div className="form-row-2">
                <div className="form-field">
                  <label className="form-label">卷轴标题</label>
                  <input
                    className="text-input"
                    value={scTitle}
                    onChange={(e) => setScTitle(e.target.value)}
                    placeholder="例如：竹林七贤之夜"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">朝代标签</label>
                  <input
                    className="text-input"
                    value={scDynasty}
                    onChange={(e) => setScDynasty(e.target.value)}
                    placeholder="魏晋 · 竹林"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-field">
                  <label className="form-label">纪年 / 时代</label>
                  <input
                    className="text-input"
                    value={scYear}
                    onChange={(e) => setScYear(e.target.value)}
                    placeholder="例如：正始年间（240-249）"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">行者化身</label>
                  <input
                    className="text-input"
                    value={scRole}
                    onChange={(e) => setScRole(e.target.value)}
                    placeholder="例如：携琴访友的山林隐客"
                  />
                </div>
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label className="form-label">开篇叙事（可换行分段）</label>
                <textarea
                  className="text-area"
                  rows={7}
                  value={scOpening}
                  onChange={(e) => setScOpening(e.target.value)}
                  placeholder="描写你穿越抵达时的风物、心境与历史人物相遇的瞬间……"
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="font-stele" style={{ color: 'var(--gold)', letterSpacing: 2, fontSize: 15 }}>
                  抉择与结局（{scChoices.length}）
                </span>
                {scChoices.length < 4 && (
                  <button
                    className="btn-ghost"
                    style={{ padding: '4px 12px', fontSize: 12 }}
                    onClick={() =>
                      setScChoices((prev) => [
                        ...prev,
                        { text: '', endingTitle: '', endingPoem: '', sealName: '' },
                      ])
                    }
                  >
                    <Plus size={13} /> 添加分支
                  </button>
                )}
              </div>

              <div style={{ maxHeight: 330, overflowY: 'auto', paddingRight: 4 }}>
                {scChoices.map((ch, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: '1px solid var(--border-subtle)',
                      background: 'rgba(255,255,255,0.025)',
                      marginBottom: 10,
                    }}
                  >
                    <div className="form-field" style={{ marginBottom: 8 }}>
                      <label className="form-label">分支 {idx + 1} · 抉择文案</label>
                      <input
                        className="text-input"
                        value={ch.text}
                        onChange={(e) =>
                          setScChoices((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                          )
                        }
                        placeholder="玩家在此刻做出的选择"
                      />
                    </div>
                    <div className="form-row-2">
                      <div className="form-field" style={{ marginBottom: 8 }}>
                        <label className="form-label">对应结局标题</label>
                        <input
                          className="text-input"
                          value={ch.endingTitle}
                          onChange={(e) =>
                            setScChoices((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, endingTitle: e.target.value } : item
                              )
                            )
                          }
                        />
                      </div>
                      <div className="form-field" style={{ marginBottom: 8 }}>
                        <label className="form-label">篆印文字（4字佳）</label>
                        <input
                          className="text-input"
                          maxLength={6}
                          value={ch.sealName}
                          onChange={(e) =>
                            setScChoices((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, sealName: e.target.value } : item
                              )
                            )
                          }
                        />
                      </div>
                    </div>
                    <input
                      className="text-input"
                      value={ch.endingPoem}
                      onChange={(e) =>
                        setScChoices((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, endingPoem: e.target.value } : item
                          )
                        )
                      }
                      placeholder="结局诗跋（可选）"
                    />
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                <button className="btn-gold" onClick={handleSaveCustomScenario}>
                  <Sparkles size={14} /> 刻卷成书，立即试玩
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
