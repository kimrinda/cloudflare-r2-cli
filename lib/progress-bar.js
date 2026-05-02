import chalk from "chalk";

const BAR_WIDTH = 24;

export class ProgressBar {
  constructor(total, stream = process.stdout) {
    this.total = total;
    this.stream = stream;
    this.lastLine = "";
  }

  render({ uploaded, failed }) {
    const line = this.buildLine({ uploaded, failed });

    if (this.stream.isTTY && canRewriteLine(this.stream)) {
      this.stream.clearLine(0);
      this.stream.cursorTo(0);
      this.stream.write(line);
    } else if (line !== this.lastLine) {
      this.stream.write(`${line}\n`);
    }

    this.lastLine = line;
  }

  finish({ uploaded, failed }) {
    const line = this.buildLine({ uploaded, failed });

    if (this.stream.isTTY && canRewriteLine(this.stream)) {
      this.stream.clearLine(0);
      this.stream.cursorTo(0);
      this.stream.write(`${line}\n`);
    } else if (line !== this.lastLine) {
      this.stream.write(`${line}\n`);
    }

    this.lastLine = line;
  }

  buildLine({ uploaded, failed }) {
    const completed = uploaded + failed;
    const remaining = Math.max(this.total - completed, 0);
    const ratio = this.total === 0 ? 1 : completed / this.total;
    const filledWidth = Math.round(ratio * BAR_WIDTH);
    const bar = `${chalk.green("#".repeat(filledWidth))}${chalk.gray("-".repeat(BAR_WIDTH - filledWidth))}`;

    return `[${bar}] ${chalk.green(`uploaded ${uploaded}/${this.total}`)} ${chalk.gray("|")} ${chalk.cyan(`remaining ${remaining}`)} ${chalk.gray("|")} ${failed > 0 ? chalk.red(`failed ${failed}`) : chalk.gray("failed 0")}`;
  }
}

function canRewriteLine(stream) {
  return typeof stream.clearLine === "function" && typeof stream.cursorTo === "function";
}
