import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Boxes, ChevronDown, ChevronRight, CircleCheck, CircleHelp, Clock, Info, Download, Flag, Gamepad2, GraduationCap, GraphStar, Menu, Moon, Package, Play, Search, Settings, Star, Sun, TriangleAlert, Trophy, Upload, UserRound, X } from "lucide-react";

const icons = {
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  "arrow-up-right": ArrowUpRight,
  "book-open": BookOpen,
  boxes: Boxes,
  "chevron-down": ChevronDown,
  "chevron-right": ChevronRight,
  "circle-check": CircleCheck,
  "circle-help": CircleHelp,
  download: Download,
  flag: Flag,
  gamepad: Gamepad2,
  "graduation-cap": GraduationCap,
  "graph-star": GraphStar,
  info: Info,
  clock: Clock,
  settings: Settings,
  upload: Upload,
  menu: Menu,
  package: Package,
  play: Play,
  search: Search,
  star: Star,
  moon: Moon,
  sun: Sun,
  user: UserRound,
  "triangle-alert": TriangleAlert,
  trophy: Trophy,
  x: X,
};

export function Icon({ name, className = "" }: { name: keyof typeof icons; className?: string }) {
  const Glyph = icons[name];
  return <Glyph size="1em" strokeWidth={2} className={`icon ${className}`} aria-hidden="true" focusable="false" />;
}
