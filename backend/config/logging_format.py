import logging


class ErrorSummary(logging.Formatter):
    """Use technical metadata only. Messages and tracebacks may include user data."""

    def format(self, record):
        summary = f'{record.levelname} {record.module}:{record.lineno}'
        if record.exc_info and record.exc_info[0]:
            summary += f' {record.exc_info[0].__name__}'
        return summary
