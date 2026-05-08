import * as React from "react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

interface TruncatedTextProps {
  text: string;
  maxLines?: 1 | 2 | 3;
  className?: string;
  showTooltip?: boolean;
}

export const TruncatedText = React.forwardRef<HTMLSpanElement, TruncatedTextProps>(
  ({ text, maxLines = 1, className, showTooltip = true }, ref) => {
    const [isOverflowing, setIsOverflowing] = React.useState(false);
    const textRef = React.useRef<HTMLSpanElement>(null);

    React.useEffect(() => {
      const element = textRef.current;
      if (element) {
        setIsOverflowing(element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight);
      }
    }, [text]);

    const lineClampClass = {
      1: 'line-clamp-1',
      2: 'line-clamp-2',
      3: 'line-clamp-3',
    }[maxLines];

    const textElement = (
      <span
        ref={(node) => {
          (textRef as React.MutableRefObject<HTMLSpanElement | null>).current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        className={cn(
          "block break-words",
          lineClampClass,
          className
        )}
      >
        {text}
      </span>
    );

    if (!showTooltip || !isOverflowing) {
      return textElement;
    }

    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            {textElement}
          </TooltipTrigger>
          <TooltipContent 
            side="top" 
            className="max-w-xs break-words"
          >
            {text}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
);

TruncatedText.displayName = "TruncatedText";
