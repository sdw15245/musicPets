import { characters } from '../../shared/characters'
export type { CommunityPost, CommunityTrack } from './schemas'
export type FeedView = 'discover' | 'mine'
export const HOT_GUIDE = '공감 10개를 처음 받으면 7일간 HOT에 올라와요.'
export type Pet = typeof characters[number]
export const getPet = (slug: string | null | undefined) => characters.find(pet => pet.slug === slug)

