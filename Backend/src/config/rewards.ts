/**
 * Nguồn cấu hình duy nhất cho phần thưởng. Backend dùng các giá trị này để
 * tính số dư; frontend có thể đọc qua API để hiển thị đúng mức hiện hành.
 * Các số dư đã tích lũy trong database không bị thay đổi khi cấu hình này đổi.
 */
export const REWARD_CONFIG = {
    lesson: {
        standardStars: 2,
        gameStars: 3,
        repeatStarsDivisor: 2,
        coinsPerStar: 5
    },
    chest: {
        stars: 5,
        coins: 50
    },
    placement: {
        stars: 10,
        coins: 25
    },
    ranking: {
        metric: 'total_stars',
        leaderboardLimit: 30,
        promotionTop: 3,
        leagues: [
            { id: 'bronze', minStars: 0, maxStars: 49 },
            { id: 'silver', minStars: 50, maxStars: 119 },
            { id: 'gold', minStars: 120, maxStars: 199 },
            { id: 'sapphire', minStars: 200, maxStars: 349 },
            { id: 'ruby', minStars: 350, maxStars: 499 },
            { id: 'diamond', minStars: 500, maxStars: 99999 }
        ]
    }
} as const;

export type RewardConfig = typeof REWARD_CONFIG;
