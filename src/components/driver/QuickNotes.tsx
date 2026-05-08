import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';

interface NoteTemplate {
  id: string;
  template_text: string;
  category: string | null;
}

interface QuickNotesProps {
  onSelectNote: (note: string) => void;
  selectedNotes: string[];
}

const DEFAULT_TEMPLATES = [
  { id: 'not-home', text: 'Niet thuis', category: 'status' },
  { id: 'delivered', text: 'Volledig geleverd', category: 'status' },
  { id: 'partial', text: 'Gedeeltelijk geleverd', category: 'status' },
  { id: 'comeback', text: 'Later terugkomen', category: 'action' },
  { id: 'refused', text: 'Geweigerd', category: 'status' },
  { id: 'signature', text: 'Handtekening ontvangen', category: 'confirmation' }
];

export const QuickNotes: React.FC<QuickNotesProps> = ({ onSelectNote, selectedNotes }) => {
  const { user } = useSimpleAuth();
  const [templates, setTemplates] = useState<NoteTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTemplates();
  }, [user]);

  const fetchTemplates = async () => {
    if (!user?.company_id) {
      // Use default templates if no company
      setTemplates(DEFAULT_TEMPLATES.map(t => ({
        id: t.id,
        template_text: t.text,
        category: t.category
      })));
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('note_templates')
        .select('*')
        .eq('company_id', user.company_id)
        .eq('is_active', true)
        .order('category', { ascending: true });

      if (error) throw error;

      if (data && data.length > 0) {
        setTemplates(data);
      } else {
        // Use defaults if no templates configured
        setTemplates(DEFAULT_TEMPLATES.map(t => ({
          id: t.id,
          template_text: t.text,
          category: t.category
        })));
      }
    } catch (error) {
      console.error('Error fetching note templates:', error);
      setTemplates(DEFAULT_TEMPLATES.map(t => ({
        id: t.id,
        template_text: t.text,
        category: t.category
      })));
    } finally {
      setLoading(false);
    }
  };

  const handleSelectTemplate = (text: string) => {
    onSelectNote(text);
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading templates...</div>;
  }

  const groupedTemplates = templates.reduce((acc, template) => {
    const category = template.category || 'other';
    if (!acc[category]) acc[category] = [];
    acc[category].push(template);
    return acc;
  }, {} as Record<string, NoteTemplate[]>);

  return (
    <div className="space-y-3">
      <div className="text-sm font-medium">Quick Notes</div>
      
      {Object.entries(groupedTemplates).map(([category, categoryTemplates]) => (
        <div key={category} className="space-y-2">
          {categoryTemplates.length > 1 && (
            <div className="text-xs text-muted-foreground capitalize">{category}</div>
          )}
          
          <div className="flex flex-wrap gap-2">
            {categoryTemplates.map((template) => {
              const isSelected = selectedNotes.includes(template.template_text);
              
              return (
                <Button
                  key={template.id}
                  type="button"
                  variant={isSelected ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleSelectTemplate(template.template_text)}
                  className="text-xs touch-manipulation active:scale-95"
                >
                  {template.template_text}
                </Button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};