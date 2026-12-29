import type { ReactNode } from "react"
import styles from "./hero.module.css"

const Anchors = ({
	points,
	size,
}: {
	points: [number, number][]
	size: number
}): ReactNode =>
	points.map(([x, y]) => (
		<rect
			key={`${x} ${y}`}
			x={x}
			y={y}
			width={size}
			height={size}
			fill="#fff"
			stroke="#171614"
			strokeWidth="1.5"
		/>
	))

const Grid = ({ opacity }: { opacity: number }): ReactNode => (
	<svg className={styles.grid} aria-hidden="true">
		<defs>
			<pattern
				id="grid"
				x="20"
				y="38"
				width="56"
				height="56"
				patternUnits="userSpaceOnUse"
			>
				<path
					d="M0 0H56M0 0V56"
					fill="none"
					stroke="#f2f0ec"
					strokeWidth="2"
					strokeOpacity={opacity}
				/>
			</pattern>
		</defs>
		<rect width="100%" height="100%" fill="url(#grid)" />
	</svg>
)

export function Drawing(): ReactNode {
	return (
		<>
			<Grid opacity={0.08} />
			<svg
				className={styles.wideDrawing}
				viewBox="0 0 1030 888"
				aria-hidden="true"
			>
				<g
					fill="none"
					stroke="#f8e9b0"
					strokeWidth="2"
					strokeLinecap="round"
					strokeDasharray="0.1 9"
				>
					<path d="M460 391C560 391 540 128 642 128" />
					<path d="M468.5 461C568.5 461 540 264 642 264" />
					<path d="M476.9 531C576.9 531 540 484 642 484" />
					<path d="M485 601C585 601 540 688 642 688" />
				</g>
				<path
					fill="#f8e9b0"
					fillRule="evenodd"
					d="M143.2 362.8H210.4Q210.4 222.8 300 222.8T389.6 362.8H456.8L490.4 642.8H109.6ZM244 362.8H356Q356 262 300 262T244 362.8Z"
				/>
				<path
					d="M210.4 362.8V222.8H389.6V362.8"
					fill="none"
					stroke="#d4821e"
					strokeWidth="1.5"
				/>
				<circle cx="210.4" cy="222.8" r="5" fill="#d4821e" />
				<circle cx="389.6" cy="222.8" r="5" fill="#d4821e" />
				<Anchors
					size={10}
					points={[
						[138.2, 357.8],
						[205.4, 357.8],
						[295, 217.8],
						[384.6, 357.8],
						[451.8, 357.8],
						[485.4, 637.8],
						[104.6, 637.8],
						[239, 357.8],
						[351, 357.8],
						[295, 257],
					]}
				/>
			</svg>
			<svg
				className={styles.narrowDrawing}
				viewBox="0 0 378 692"
				aria-hidden="true"
			>
				<path
					d="M189 297.2V560"
					fill="none"
					stroke="#f8e9b0"
					strokeWidth="2"
					strokeLinecap="round"
					strokeDasharray="0.1 8"
				/>
				<path
					fill="#f8e9b0"
					fillRule="evenodd"
					d="M107.8 152.2H142.6Q142.6 79.7 189 79.7T235.4 152.2H270.2L287.6 297.2H90.4ZM160 152.2H218Q218 100 189 100T160 152.2Z"
				/>
				<path
					d="M142.6 152.2V79.7H235.4V152.2"
					fill="none"
					stroke="#d4821e"
					strokeWidth="1.5"
				/>
				<circle cx="142.6" cy="79.7" r="4" fill="#d4821e" />
				<circle cx="235.4" cy="79.7" r="4" fill="#d4821e" />
				<Anchors
					size={8}
					points={[
						[103.8, 148.2],
						[138.6, 148.2],
						[185, 75.7],
						[231.4, 148.2],
						[266.2, 148.2],
						[283.6, 293.2],
						[86.4, 293.2],
						[156, 148.2],
						[214, 148.2],
						[185, 96],
					]}
				/>
			</svg>
		</>
	)
}
