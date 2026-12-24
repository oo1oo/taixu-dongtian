import { useRef, useState } from 'react';
import { Download, RotateCcw, Sparkles, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { exportJsonFile, type StateUpdater } from '../engine/storage';
import type { UserState } from '../types/world';

interface SettingsModalProps {
  state: UserState;
  updater: StateUpdater;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function SettingsModal({ state, updater, onClose, onToast }: SettingsModalProps) {
  const [name, setName] = useState(state.travelerName);
  const [llm, setLlm] = useState(state.llmConfig);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSave = () => {
    updater.setTravelerName(name.trim() || '云游行者');
    updater.updateLLMConfig(llm);
    onToast('洞天设置已铭记');
    onClose();
  };

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as UserState;
        if (!parsed.stats || !parsed.courtyard) {
          throw new Error('格式不符');
        }
        updater.importState(parsed);
        onToast('已恢复《太虚档案》');
        onClose();
      } catch {
        onToast('导入失败：请确认选择的是有效的档案 JSON');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="panel modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="section-heading">
          <h2 className="section-title">太虚司阁 · 设置</h2>
          <button className="icon-btn" onClick={onClose} aria-label="关闭设置">
            <X size={16} />
          </button>
        </div>

        <div className="form-field">
          <label className="form-label">行者道号 / 称呼</label>
          <input
            className="text-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：青莲居士"
          />
        </div>

        <div className="form-field" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="form-label" style={{ margin: 0 }}>五声音阶古琴音效</div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>翻卷、抽签、落子时轻拨宫商角徵羽</div>
          </div>
          <button
            className={`btn-ghost ${state.soundEnabled ? 'active' : ''}`}
            onClick={() => updater.setSoundEnabled(!state.soundEnabled)}
          >
            {state.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {state.soundEnabled ? '已开启' : '已静音'}
          </button>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: '18px 0' }} />

        <div className="form-field" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={15} color="#cba868" />
            <div>
              <div className="form-label" style={{ margin: 0 }}>灵识 LLM 模式（可选 BYOK）</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                默认使用本地经典语料引擎，无需密钥；开启后可接入任意 OpenAI 兼容 API
              </div>
            </div>
          </div>
          <button
            className={`btn-ghost ${llm.enabled ? 'active' : ''}`}
            onClick={() => setLlm((prev) => ({ ...prev, enabled: !prev.enabled }))}
          >
            {llm.enabled ? '已启用' : '离线模式'}
          </button>
        </div>

        {llm.enabled && (
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)', marginBottom: 16 }}>
            <div className="form-field">
              <label className="form-label">Base URL（OpenAI 兼容）</label>
              <input
                className="text-input"
                value={llm.baseUrl}
                onChange={(e) => setLlm((prev) => ({ ...prev, baseUrl: e.target.value }))}
                placeholder="https://api.deepseek.com/v1"
              />
            </div>
            <div className="form-row-2">
              <div className="form-field">
                <label className="form-label">Model 名称</label>
                <input
                  className="text-input"
                  value={llm.model}
                  onChange={(e) => setLlm((prev) => ({ ...prev, model: e.target.value }))}
                  placeholder="deepseek-chat"
                />
              </div>
              <div className="form-field">
                <label className="form-label">API Key（仅本地保存）</label>
                <input
                  className="text-input"
                  type="password"
                  value={llm.apiKey}
                  onChange={(e) => setLlm((prev) => ({ ...prev, apiKey: e.target.value }))}
                  placeholder="sk-..."
                />
              </div>
            </div>
          </div>
        )}

        <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: '18px 0' }} />

        <div className="form-label">档案备份与重置</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 22 }}>
          <button
            className="btn-ghost"
            onClick={() => exportJsonFile(state, 'taixu-dongtian-save.json')}
          >
            <Download size={14} /> 导出《太虚档案》
          </button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> 导入档案
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
            }}
          />
          <button
            className="btn-ghost"
            style={{ color: '#e5928c', borderColor: 'rgba(185,60,52,0.4)' }}
            onClick={() => {
              if (window.confirm('确定重开洞天？将清空本地印记、心境录与自建庭院。')) {
                updater.resetState();
                onToast('太虚重开，万物归零');
                onClose();
              }
            }}
          >
            <RotateCcw size={14} /> 重置进度
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button className="btn-ghost" onClick={onClose}>
            取消
          </button>
          <button className="btn-gold" onClick={handleSave}>
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
}
