import { forwardRef, TableHTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from 'react'
import { clsx } from 'clsx'

interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  striped?: boolean
  hoverable?: boolean
}

export const Table = forwardRef<HTMLTableElement, TableProps>(
  ({ className = '', striped = true, hoverable = true, children, ...props }, ref) => {
    return (
      <div className="table-container">
        <table
          ref={ref}
          className={clsx('table', striped && 'table-striped', hoverable && 'table-hover', className)}
          {...props}
        >
          {children}
        </table>
      </div>
    )
  }
)

Table.displayName = 'Table'

interface TheadProps extends React.HTMLAttributes<HTMLTableSectionElement> {}

export const Thead = forwardRef<HTMLTableSectionElement, TheadProps>(
  ({ className = '', children, ...props }, ref) => {
    return <thead ref={ref} className={className} {...props}>{children}</thead>
  }
)

Thead.displayName = 'Thead'

interface TbodyProps extends React.HTMLAttributes<HTMLTableSectionElement> {}

export const Tbody = forwardRef<HTMLTableSectionElement, TbodyProps>(
  ({ className = '', children, ...props }, ref) => {
    return <tbody ref={ref} className={className} {...props}>{children}</tbody>
  }
)

Tbody.displayName = 'Tbody'

interface TrProps extends React.HTMLAttributes<HTMLTableRowElement> {}

export const Tr = forwardRef<HTMLTableRowElement, TrProps>(
  ({ className = '', children, ...props }, ref) => {
    return <tr ref={ref} className={className} {...props}>{children}</tr>
  }
)

Tr.displayName = 'Tr'

interface ThProps extends ThHTMLAttributes<HTMLTableCellElement> {
  width?: string
}

export const Th = forwardRef<HTMLTableCellElement, ThProps>(
  ({ className = '', width, children, ...props }, ref) => {
    return (
      <th
        ref={ref}
        className={className}
        style={{ width }}
        {...props}
      >
        {children}
      </th>
    )
  }
)

Th.displayName = 'Th'

interface TdProps extends TdHTMLAttributes<HTMLTableCellElement> {}

export const Td = forwardRef<HTMLTableCellElement, TdProps>(
  ({ className = '', children, ...props }, ref) => {
    return <td ref={ref} className={className} {...props}>{children}</td>
  }
)

Td.displayName = 'Td'