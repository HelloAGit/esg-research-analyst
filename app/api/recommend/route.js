import {handleStage} from '../../../lib/engine.mjs'
export const runtime = 'nodejs'
export const maxDuration = 60
export async function POST(request) {return handleStage(request, 'recommend')}
