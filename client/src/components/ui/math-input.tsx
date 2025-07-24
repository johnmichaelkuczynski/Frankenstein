import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Calculator } from "lucide-react";
import { cn } from "@/lib/utils";
import { renderMathString, renderMathInElement } from "@/lib/math-renderer";
import MathPalette from "./math-palette";

interface MathInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  showPreview?: boolean;
  showMathKeyboard?: boolean;
  onKeyDown?: (e: React.KeyboardEvent) => void;
}

export default function MathInput({ 
  value, 
  onChange, 
  placeholder = "Type your message or click the calculator icon for math notation...",
  className = "",
  showPreview = true,
  showMathKeyboard = true,
  onKeyDown
}: MathInputProps) {
  const [showPalette, setShowPalette] = useState(false);
  const [palettePosition, setPalettePosition] = useState({ x: 100, y: 100 });
  const [paletteSize, setPaletteSize] = useState({ width: 500, height: 400 });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [resizeDirection, setResizeDirection] = useState<string>('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // Re-render math when value changes
  useEffect(() => {
    if (previewRef.current) {
      // Small delay to ensure DOM is updated
      setTimeout(() => {
        if (previewRef.current) {
          renderMathInElement(previewRef.current);
        }
      }, 50);
    }
  }, [value]);

  const handleInsert = (latex: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const beforeCursor = value.substring(0, start);
    const afterCursor = value.substring(end);
    
    // Wrap the LaTeX in $ delimiters for inline math
    const mathNotation = `$${latex}$`;
    const newValue = beforeCursor + mathNotation + afterCursor;
    
    onChange(newValue);
    
    // Set cursor position after the inserted math
    setTimeout(() => {
      const newPosition = start + mathNotation.length;
      textarea.setSelectionRange(newPosition, newPosition);
      textarea.focus();
      
      // CRITICAL: Prevent any form submission events
      textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, { once: true });
    }, 0);
  };

  const handleDragStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - palettePosition.x,
      y: e.clientY - palettePosition.y
    });
    
    const handleMouseMove = (moveEvent: MouseEvent) => {
      setPalettePosition({
        x: moveEvent.clientX - dragStart.x,
        y: moveEvent.clientY - dragStart.y
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleResize = (e: React.MouseEvent, direction: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    setResizeDirection(direction);
    
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = paletteSize.width;
    const startHeight = paletteSize.height;
    const startPosX = palettePosition.x;
    const startPosY = palettePosition.y;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      
      let newWidth = startWidth;
      let newHeight = startHeight;
      let newX = startPosX;
      let newY = startPosY;

      // Handle different resize directions
      if (direction.includes('e')) newWidth = Math.max(300, startWidth + deltaX);
      if (direction.includes('w')) {
        newWidth = Math.max(300, startWidth - deltaX);
        newX = startPosX + (startWidth - newWidth);
      }
      if (direction.includes('s')) newHeight = Math.max(200, startHeight + deltaY);
      if (direction.includes('n')) {
        newHeight = Math.max(200, startHeight - deltaY);
        newY = startPosY + (startHeight - newHeight);
      }

      setPaletteSize({ width: newWidth, height: newHeight });
      setPalettePosition({ x: newX, y: newY });
    };

    const onMouseUp = () => {
      setIsResizing(false);
      setResizeDirection('');
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  // Create a hybrid display that shows both text and rendered math
  const createHybridDisplay = () => {
    if (!showPreview || !value) return null;

    // Split the content by $ delimiters to separate text and math
    const parts = value.split(/(\$[^$]+\$)/g);
    
    return (
      <div className="mt-2 p-3 bg-muted rounded border w-full">
        <div className="text-xs text-muted-foreground mb-2">Preview:</div>
        <div 
          ref={previewRef}
          className="text-sm min-h-[1.5rem] leading-relaxed math-preview"
          style={{
            wordBreak: 'break-all',
            overflowWrap: 'break-word',
            whiteSpace: 'pre-wrap',
            width: '100%',
            boxSizing: 'border-box',
            maxHeight: '120px',
            overflowY: 'auto',
            overflowX: 'hidden'
          }}
        >
          {parts.map((part, index) => {
            if (part.startsWith('$') && part.endsWith('$')) {
              // This is a math expression - extract content without delimiters
              const mathContent = part.slice(1, -1); // Remove $ delimiters
              return (
                <span 
                  key={index}
                  className="inline-block bg-blue-50 dark:bg-blue-900/20 px-1 py-0.5 rounded mx-0.5 align-middle max-w-full"
                  style={{ overflow: 'hidden' }}
                  dangerouslySetInnerHTML={{ __html: renderMathString(mathContent, false) }}
                />
              );
            } else {
              // This is regular text - force aggressive word breaking
              return part ? (
                <span 
                  key={index}
                  style={{ 
                    wordBreak: 'break-all',
                    overflowWrap: 'break-word',
                    display: 'inline',
                    width: '100%'
                  }}
                >
                  {part}
                </span>
              ) : null;
            }
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="relative">
      <div className="relative">
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Call the passed onKeyDown handler first
            if (onKeyDown) {
              onKeyDown(e);
            }
            // Prevent form submission on Enter key
            if (e.key === 'Enter' && !e.shiftKey) {
              e.stopPropagation();
            }
          }}
          placeholder={placeholder}
          className={cn("pr-10", className)}
        />
        {showMathKeyboard && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowPalette(!showPalette);
            }}
            className="absolute top-2 right-2 h-6 w-6 p-0"
            title="Open math keyboard"
          >
            <Calculator className="h-4 w-4" />
          </Button>
        )}
      </div>
      
      {createHybridDisplay()}
      
      {showPalette && (
        <div 
          className="fixed bg-white dark:bg-gray-800 border-2 border-blue-500 rounded-lg shadow-2xl select-none"
          style={{ 
            position: 'fixed',
            left: palettePosition.x,
            top: palettePosition.y,
            width: paletteSize.width,
            height: paletteSize.height,
            zIndex: 99999,
            cursor: isDragging ? 'grabbing' : 'grab'
          }}

        >
          {/* Header for dragging */}
          <div 
            className="bg-blue-500 text-white px-3 py-2 rounded-t-lg flex justify-between items-center cursor-grab active:cursor-grabbing"
            onMouseDown={handleDragStart}
          >
            <span className="text-sm font-medium">Math Symbols (drag to move)</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowPalette(false)}
              className="h-6 w-6 p-0 text-white hover:bg-blue-600"
              onMouseDown={(e) => e.stopPropagation()}
            >
              ×
            </Button>
          </div>
          
          {/* Scrollable content area */}
          <div style={{ 
            height: paletteSize.height - 40, 
            overflow: 'auto',
            cursor: 'default'
          }} 
          onMouseDown={(e) => e.stopPropagation()}>
            <MathPalette onInsert={handleInsert} onClose={() => setShowPalette(false)} />
          </div>
          
          {/* Resize handles for all corners and edges */}
          {/* Corner handles */}
          <div 
            className="absolute top-0 left-0 w-3 h-3 bg-blue-500 cursor-nw-resize opacity-75 hover:opacity-100"
            onMouseDown={(e) => handleResize(e, 'nw')}
          />
          <div 
            className="absolute top-0 right-0 w-3 h-3 bg-blue-500 cursor-ne-resize opacity-75 hover:opacity-100"
            onMouseDown={(e) => handleResize(e, 'ne')}
          />
          <div 
            className="absolute bottom-0 left-0 w-3 h-3 bg-blue-500 cursor-sw-resize opacity-75 hover:opacity-100"
            onMouseDown={(e) => handleResize(e, 'sw')}
          />
          <div 
            className="absolute bottom-0 right-0 w-3 h-3 bg-blue-500 cursor-se-resize opacity-75 hover:opacity-100"
            onMouseDown={(e) => handleResize(e, 'se')}
          />
          
          {/* Edge handles */}
          <div 
            className="absolute top-0 left-3 right-3 h-2 cursor-n-resize opacity-50 hover:opacity-75"
            onMouseDown={(e) => handleResize(e, 'n')}
          />
          <div 
            className="absolute bottom-0 left-3 right-3 h-2 cursor-s-resize opacity-50 hover:opacity-75"
            onMouseDown={(e) => handleResize(e, 's')}
          />
          <div 
            className="absolute left-0 top-3 bottom-3 w-2 cursor-w-resize opacity-50 hover:opacity-75"
            onMouseDown={(e) => handleResize(e, 'w')}
          />
          <div 
            className="absolute right-0 top-3 bottom-3 w-2 cursor-e-resize opacity-50 hover:opacity-75"
            onMouseDown={(e) => handleResize(e, 'e')}
          />
        </div>
      )}
    </div>
  );
}