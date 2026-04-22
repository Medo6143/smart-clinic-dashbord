import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { collection, query, orderBy, getDocs, where, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface HealthContent {
  id: string;
  title: string;
  description: string;
  category: 'condition' | 'treatment' | 'prevention' | 'lifestyle' | 'medication' | 'emergency';
  type: 'article' | 'video' | 'infographic' | 'quiz' | 'guide';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  readTime: number;
  content: string;
  imageUrl?: string;
  videoUrl?: string;
  tags: string[];
  author: string;
  publishedAt: any;
  views: number;
  likes: number;
  bookmarks: number;
  relatedConditions: string[];
  ageGroups: string[];
  languages: string[];
  featured: boolean;
}

interface UserProgress {
  contentId: string;
  userId: string;
  startedAt: any;
  completedAt?: any;
  progress: number; // 0-100
  quizScore?: number;
  bookmarked: boolean;
  liked: boolean;
  lastViewed: any;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  count: number;
}

export function HealthEducationLibrary() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [content, setContent] = useState<HealthContent[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [userProgress, setUserProgress] = useState<UserProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedContent, setSelectedContent] = useState<HealthContent | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    loadHealthContent();
  }, [user?.uid, selectedCategory, selectedType, searchQuery]);

  const loadHealthContent = async () => {
    if (!user?.uid) return;

    setLoading(true);
    try {
      // Load health content
      let contentQuery = query(
        collection(db, 'healthContent'),
        orderBy('publishedAt', 'desc')
      );

      const contentSnapshot = await getDocs(contentQuery);
      const contentList = contentSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as HealthContent[];

      // Filter content
      let filteredContent = contentList;

      if (selectedCategory !== 'all') {
        filteredContent = filteredContent.filter(item => item.category === selectedCategory);
      }

      if (selectedType !== 'all') {
        filteredContent = filteredContent.filter(item => item.type === selectedType);
      }

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        filteredContent = filteredContent.filter(item =>
          item.title.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query) ||
          item.tags.some(tag => tag.toLowerCase().includes(query))
        );
      }

      setContent(filteredContent);

      // Load user progress
      const progressQuery = query(
        collection(db, 'users', user.uid, 'healthProgress'),
        where('userId', '==', user.uid)
      );

      const progressSnapshot = await getDocs(progressQuery);
      const progressList = progressSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as UserProgress[];

      setUserProgress(progressList);

      // Calculate categories
      const categoryData: Category[] = [
        {
          id: 'condition',
          name: isRtl ? 'الحالات الصحية' : 'Conditions',
          icon: 'sick',
          color: 'error',
          description: isRtl ? 'فهم الحالات والأمراض المختلفة' : 'Understanding various conditions and diseases',
          count: contentList.filter(item => item.category === 'condition').length
        },
        {
          id: 'treatment',
          name: isRtl ? 'العلاجات' : 'Treatments',
          icon: 'medication',
          color: 'primary',
          description: isRtl ? 'خيارات العلاج المتاحة' : 'Available treatment options',
          count: contentList.filter(item => item.category === 'treatment').length
        },
        {
          id: 'prevention',
          name: isRtl ? 'الوقاية' : 'Prevention',
          icon: 'health_and_safety',
          color: 'success',
          description: isRtl ? 'نصائح للوقاية من الأمراض' : 'Tips for disease prevention',
          count: contentList.filter(item => item.category === 'prevention').length
        },
        {
          id: 'lifestyle',
          name: isRtl ? 'نمط الحياة' : 'Lifestyle',
          icon: 'self_improvement',
          color: 'tertiary',
          description: isRtl ? 'تحسين جودة الحياة' : 'Improving quality of life',
          count: contentList.filter(item => item.category === 'lifestyle').length
        },
        {
          id: 'medication',
          name: isRtl ? 'الأدوية' : 'Medication',
          icon: 'pill',
          color: 'warning',
          description: isRtl ? 'معلومات عن الأدوية' : 'Medication information',
          count: contentList.filter(item => item.category === 'medication').length
        },
        {
          id: 'emergency',
          name: isRtl ? 'الطوارئ' : 'Emergency',
          icon: 'emergency',
          color: 'error',
          description: isRtl ? 'ماذا تفعل في حالات الطوارئ' : 'What to do in emergencies',
          count: contentList.filter(item => item.category === 'emergency').length
        }
      ];

      setCategories(categoryData);
    } catch (error) {
      console.error('Error loading health content:', error);
    } finally {
      setLoading(false);
    }
  };

  const trackContentView = async (contentId: string) => {
    if (!user?.uid) return;

    try {
      const progressRef = doc(db, 'users', user.uid, 'healthProgress', contentId);
      const existingProgress = userProgress.find(p => p.contentId === contentId);

      if (existingProgress) {
        await updateDoc(progressRef, {
          progress: Math.min(100, existingProgress.progress + 10),
          lastViewed: new Date()
        });
      } else {
        await updateDoc(progressRef, {
          contentId,
          userId: user.uid,
          startedAt: new Date(),
          progress: 10,
          bookmarked: false,
          liked: false,
          lastViewed: new Date()
        }, { merge: true });
      }

      // Update content views
      const contentRef = doc(db, 'healthContent', contentId);
      await updateDoc(contentRef, {
        views: (content.find(c => c.id === contentId)?.views || 0) + 1
      });
    } catch (error) {
      console.error('Error tracking content view:', error);
    }
  };

  const toggleBookmark = async (contentId: string) => {
    if (!user?.uid) return;

    try {
      const progressRef = doc(db, 'users', user.uid, 'healthProgress', contentId);
      const existingProgress = userProgress.find(p => p.contentId === contentId);
      const newBookmarked = !existingProgress?.bookmarked;

      await updateDoc(progressRef, {
        bookmarked: newBookmarked
      });

      // Update content bookmarks count
      const contentRef = doc(db, 'healthContent', contentId);
      await updateDoc(contentRef, {
        bookmarks: (content.find(c => c.id === contentId)?.bookmarks || 0) + (newBookmarked ? 1 : -1)
      });

      // Update local state
      setUserProgress(prev => prev.map(p => 
        p.contentId === contentId 
          ? { ...p, bookmarked: newBookmarked }
          : p
      ));
    } catch (error) {
      console.error('Error toggling bookmark:', error);
    }
  };

  const toggleLike = async (contentId: string) => {
    if (!user?.uid) return;

    try {
      const progressRef = doc(db, 'users', user.uid, 'healthProgress', contentId);
      const existingProgress = userProgress.find(p => p.contentId === contentId);
      const newLiked = !existingProgress?.liked;

      await updateDoc(progressRef, {
        liked: newLiked
      });

      // Update content likes count
      const contentRef = doc(db, 'healthContent', contentId);
      await updateDoc(contentRef, {
        likes: (content.find(c => c.id === contentId)?.likes || 0) + (newLiked ? 1 : -1)
      });

      // Update local state
      setUserProgress(prev => prev.map(p => 
        p.contentId === contentId 
          ? { ...p, liked: newLiked }
          : p
      ));
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const getUserProgress = (contentId: string) => {
    return userProgress.find(p => p.contentId === contentId);
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'article': return 'article';
      case 'video': return 'videocam';
      case 'infographic': return 'infographic';
      case 'quiz': return 'quiz';
      case 'guide': return 'menu_book';
      default: return 'description';
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'text-success bg-success/10';
      case 'intermediate': return 'text-warning bg-warning/10';
      case 'advanced': return 'text-error bg-error/10';
      default: return 'text-on-surface-variant bg-surface-container-high';
    }
  };

  const formatReadTime = (minutes: number) => {
    return `${minutes} ${isRtl ? 'دقيقة قراءة' : 'min read'}`;
  };

  const ContentCard = ({ item }: { item: HealthContent }) => {
    const progress = getUserProgress(item.id);
    const isBookmarked = progress?.bookmarked || false;
    const isLiked = progress?.liked || false;
    const progressPercentage = progress?.progress || 0;

    return (
      <div className="bg-surface-container-low rounded-xl overflow-hidden border border-outline-variant/10 hover:shadow-lg transition-shadow">
        {item.imageUrl && (
          <div className="h-48 bg-surface-container-high relative">
            <img
              src={item.imageUrl}
              alt={item.title}
              className="w-full h-full object-cover"
            />
            {item.featured && (
              <div className="absolute top-2 left-2 bg-primary text-on-primary px-2 py-1 rounded-full text-xs font-medium">
                {isRtl ? 'مميز' : 'Featured'}
              </div>
            )}
            {progressPercentage > 0 && (
              <div className="absolute bottom-0 left-0 right-0 bg-black/50">
                <div className="h-1 bg-white/30">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="p-4">
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="material-symbols-outlined text-sm text-on-surface-variant">
                  {getTypeIcon(item.type)}
                </span>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(item.difficulty)}`}>
                  {item.difficulty}
                </span>
                <span className="text-xs text-on-surface-40">
                  {formatReadTime(item.readTime)}
                </span>
              </div>
              
              <h3 className="font-bold text-on-surface mb-2 line-clamp-2">
                {item.title}
              </h3>
              
              <p className="text-sm text-on-surface-variant mb-3 line-clamp-2">
                {item.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 mb-3">
            {item.tags.slice(0, 3).map((tag, index) => (
              <span
                key={index}
                className="px-2 py-1 bg-surface-container-high rounded-lg text-xs text-on-surface-variant"
              >
                {tag}
              </span>
            ))}
            {item.tags.length > 3 && (
              <span className="px-2 py-1 bg-surface-container-high rounded-lg text-xs text-on-surface-variant">
                +{item.tags.length - 3}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-xs text-on-surface-40">
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">visibility</span>
                <span>{item.views}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">thumb_up</span>
                <span>{item.likes}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">bookmark</span>
                <span>{item.bookmarks}</span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => toggleLike(item.id)}
                className={isLiked ? 'text-error' : 'text-on-surface-variant'}
              >
                <span className="material-symbols-outlined text-sm">
                  {isLiked ? 'favorite' : 'favorite_border'}
                </span>
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={() => toggleBookmark(item.id)}
                className={isBookmarked ? 'text-primary' : 'text-on-surface-variant'}
              >
                <span className="material-symbols-outlined text-sm">
                  {isBookmarked ? 'bookmark' : 'bookmark_border'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" height={80} />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <LoadingSkeleton key={i} variant="card" height={300} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-on-surface">
            {isRtl ? 'مكتبة التعليم الصحي' : 'Health Education Library'}
          </h1>
          <p className="text-on-surface-variant mt-1">
            {isRtl ? 'تعلم عن صحتك والعناية بها' : 'Learn about your health and how to care for it'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-surface-container-high rounded-lg border border-outline-variant/10">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('grid')}
              className={viewMode === 'grid' ? 'bg-primary/10 text-primary' : ''}
            >
              <span className="material-symbols-outlined">grid_view</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('list')}
              className={viewMode === 'list' ? 'bg-primary/10 text-primary' : ''}
            >
              <span className="material-symbols-outlined">list</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isRtl ? 'ابحث عن محتوى صحي...' : 'Search health content...'}
            className="w-full px-4 py-2 bg-surface-container-high rounded-xl text-on-surface placeholder:text-on-surface-variant border border-outline-variant/10 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-4 py-2 bg-surface-container-high rounded-xl text-sm font-medium text-on-surface border border-outline-variant/10"
        >
          <option value="all">{isRtl ? 'جميع الفئات' : 'All Categories'}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="px-4 py-2 bg-surface-container-high rounded-xl text-sm font-medium text-on-surface border border-outline-variant/10"
        >
          <option value="all">{isRtl ? 'جميع الأنواع' : 'All Types'}</option>
          <option value="article">{isRtl ? 'مقالات' : 'Articles'}</option>
          <option value="video">{isRtl ? 'فيديوهات' : 'Videos'}</option>
          <option value="infographic">{isRtl ? 'رسوم بيانية' : 'Infographics'}</option>
          <option value="quiz">{isRtl ? 'اختبارات' : 'Quizzes'}</option>
          <option value="guide">{isRtl ? 'أدلة' : 'Guides'}</option>
        </select>
      </div>

      {/* Categories */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {categories.map((category) => (
          <div
            key={category.id}
            onClick={() => setSelectedCategory(category.id)}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              selectedCategory === category.id
                ? 'bg-primary/10 border-primary text-primary'
                : 'bg-surface-container-low border-outline-variant/10 hover:bg-surface-container-high'
            }`}
          >
            <div className="flex items-center gap-3 mb-2">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-${category.color}/10 text-${category.color}`}>
                <span className="material-symbols-outlined text-lg">{category.icon}</span>
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-sm">{category.name}</h4>
                <p className="text-xs opacity-70">{category.count} {isRtl ? 'عناصر' : 'items'}</p>
              </div>
            </div>
            <p className="text-xs opacity-80 line-clamp-2">{category.description}</p>
          </div>
        ))}
      </div>

      {/* Content Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-on-surface">
            {isRtl ? 'المحتوى' : 'Content'} ({content.length})
          </h3>
          
          <div className="flex items-center gap-2">
            <span className="text-sm text-on-surface-variant">
              {isRtl ? 'مرتب حسب' : 'Sorted by'} {isRtl ? 'الأحدث' : 'Newest'}
            </span>
          </div>
        </div>

        {content.length === 0 ? (
          <div className="text-center py-12">
            <span className="material-symbols-outlined text-4xl text-on-surface/20 mb-2">search_off</span>
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              {isRtl ? 'لا يوجد محتوى' : 'No content found'}
            </p>
            <p className="text-xs text-on-surface/40 mt-2">
              {isRtl ? 'جرب تغيير الفلاتر أو البحث' : 'Try changing filters or search terms'}
            </p>
          </div>
        ) : (
          <div className={`grid gap-6 ${
            viewMode === 'grid' 
              ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' 
              : 'grid-cols-1'
          }`}>
            {content.map((item) => (
              <div key={item.id} onClick={() => {
                trackContentView(item.id);
                setSelectedContent(item);
              }}>
                <ContentCard item={item} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Content Detail Modal */}
      {selectedContent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-surface-container-lowest rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h2 className="text-2xl font-black text-on-surface mb-2">
                    {selectedContent.title}
                  </h2>
                  <div className="flex items-center gap-4 text-sm text-on-surface-variant">
                    <span>{selectedContent.author}</span>
                    <span>•</span>
                    <span>{selectedContent.publishedAt?.toDate().toLocaleDateString()}</span>
                    <span>•</span>
                    <span>{formatReadTime(selectedContent.readTime)}</span>
                  </div>
                </div>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedContent(null)}
                >
                  <span className="material-symbols-outlined">close</span>
                </Button>
              </div>

              <div className="prose max-w-none">
                <div className="text-on-surface leading-relaxed">
                  {selectedContent.content}
                </div>
              </div>

              <div className="flex items-center justify-between mt-6 pt-6 border-t border-outline-variant/10">
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => toggleLike(selectedContent.id)}
                    className={getUserProgress(selectedContent.id)?.liked ? 'text-error' : ''}
                  >
                    <span className="material-symbols-outlined">
                      {getUserProgress(selectedContent.id)?.liked ? 'favorite' : 'favorite_border'}
                    </span>
                    {selectedContent.likes}
                  </Button>
                  
                  <Button
                    variant="ghost"
                    onClick={() => toggleBookmark(selectedContent.id)}
                    className={getUserProgress(selectedContent.id)?.bookmarked ? 'text-primary' : ''}
                  >
                    <span className="material-symbols-outlined">
                      {getUserProgress(selectedContent.id)?.bookmarked ? 'bookmark' : 'bookmark_border'}
                    </span>
                    {selectedContent.bookmarks}
                  </Button>
                </div>

                <Button>
                  {isRtl ? 'متابعة' : 'Continue'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
