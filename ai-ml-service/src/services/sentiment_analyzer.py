"""
Sentiment Analysis Service
Uses VADER for sentiment scoring
Location: ai-ml-service/src/services/sentiment_analyzer.py
"""

from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
from src.models.analysis import SentimentScore


class SentimentAnalyzer:
    """
    Sentiment analysis using VADER.
    Returns positive, negative, neutral, and compound scores.
    """
    
    def __init__(self):
        self.analyzer = SentimentIntensityAnalyzer()
    
    def analyze(self, text: str) -> SentimentScore:
        """
        Analyze sentiment of text.
        
        Returns:
        - positive: 0.0 to 1.0
        - negative: 0.0 to 1.0
        - neutral: 0.0 to 1.0
        - compound: -1.0 to 1.0 (overall sentiment)
        """
        
        scores = self.analyzer.polarity_scores(text)
        
        return SentimentScore(
            positive=round(scores['pos'], 2),
            negative=round(scores['neg'], 2),
            neutral=round(scores['neu'], 2),
            compound=round(scores['compound'], 2)
        )


# Export instance
sentiment_analyzer = SentimentAnalyzer()