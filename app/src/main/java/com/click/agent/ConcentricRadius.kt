package com.click.agent

object ConcentricRadius {
    fun getInnerRadiusDp(
        outerRadiusDp: Float,
        paddingDp: Float,
        borderWidthDp: Float = 0f,
        ownRadiusDp: Float = outerRadiusDp
    ): Float {
        if (outerRadiusDp <= 0f) return ownRadiusDp
        val d = borderWidthDp + paddingDp
        val floor = outerRadiusDp * 0.5f
        return when {
            d <= floor -> outerRadiusDp - d
            d <= outerRadiusDp * 1.25f -> floor
            d >= outerRadiusDp * 2f -> ownRadiusDp
            else -> {
                val t = (d - outerRadiusDp * 1.25f) / (outerRadiusDp * 0.75f)
                floor + t * (ownRadiusDp - floor)
            }
        }
    }
}
