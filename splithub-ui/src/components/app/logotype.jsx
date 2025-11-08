import React, { useEffect, useState } from "react"

const RandomTextStyle = () => {
  const [style, setStyle] = useState({})

  useEffect(() => {
    const changeStyle = () => {
      const colors = ["#46b5ff", "#FF46E1", "#FF8946", "#000000", "#b5e916"]
      const decorations = ["none", "underline", "overline"]
      const styles = ["normal", "italic", "oblique"]
      const fontFamilies = ["Arial", "Sora", "Raleway", "Libre Baskerville"]
      const fontWeights = ["normal", "bold", "lighter"]

      const randomColor = colors[Math.floor(Math.random() * colors.length)]
      const randomDecoration = decorations[Math.floor(Math.random() * decorations.length)]
      const randomFontStyle = styles[Math.floor(Math.random() * styles.length)]
      const randomFontFamily = fontFamilies[Math.floor(Math.random() * fontFamilies.length)]
      const randomFontWeight = fontWeights[Math.floor(Math.random() * fontWeights.length)]

      setStyle({
        color: randomColor,
        textDecoration: randomDecoration,
        fontStyle: randomFontStyle,
        fontFamily: randomFontFamily,
        fontWeight: randomFontWeight,
      })
    }

    const intervalId = setInterval(changeStyle, 1000)

    // Cleanup function to clear the interval when the component is unmounted
    return () => clearInterval(intervalId)
  }, [])

  return (
  <div className="logo">
    <span style={style}>SplitHub</span>
  </div>
  )
}

export default RandomTextStyle