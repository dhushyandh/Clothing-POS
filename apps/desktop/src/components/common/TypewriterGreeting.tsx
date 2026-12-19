import React, { useState, useEffect } from 'react'

interface TypewriterGreetingProps {
  userName?: string
  className?: string
}

export const TypewriterGreeting: React.FC<TypewriterGreetingProps> = ({
  userName = 'Admin',
  className = '',
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour >= 4 && hour < 12) return `Good Morning, ${userName}`
    if (hour >= 12 && hour < 17) return `Good Afternoon, ${userName}`
    return `Good Evening, ${userName}`
  }

  const fullText = getGreeting()
  const [displayedText, setDisplayedText] = useState('')
  const [isDone, setIsDone] = useState(false)

  useEffect(() => {
    let index = 0
    setDisplayedText('')
    setIsDone(false)

    const startTimer = setTimeout(() => {
      const typingInterval = setInterval(() => {
        index++
        setDisplayedText(fullText.slice(0, index))
        if (index >= fullText.length) {
          clearInterval(typingInterval)
          setIsDone(true)
        }
      }, 42)

      return () => clearInterval(typingInterval)
    }, 120)

    return () => clearTimeout(startTimer)
  }, [fullText])

  return (
    <span className={`inline-flex items-center ${className}`}>
      <span>{displayedText}</span>
      <span
        aria-hidden="true"
        className={`ml-1 inline-block w-[3px] h-[0.88em] bg-[#B88246] rounded-full align-middle transition-opacity duration-300 ${
          isDone ? 'animate-cursor-blink opacity-50' : 'opacity-100'
        }`}
      />
    </span>
  )
}
